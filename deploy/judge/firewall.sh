#!/usr/bin/env bash
# 채점 서버 방화벽. 제출 코드가 외부로 접근하지 못하도록 나가는 통신을 기본 차단한다.
#   sudo ./firewall.sh             # 규칙 적용
#   sudo ./firewall.sh --allow-pull # 이미지 받을 때만 잠시 HTTPS(443) 외부 통신 허용
#
# - 들어오는 통신: 관리자 IP 의 SSH 만 허용
# - 나가는 통신: API 서버 Redis(6379), DNS, (옵션) 이미지 레지스트리 HTTPS 만 허용
# - 컨테이너 통신은 Docker 가 ufw 를 우회하므로 DOCKER-USER 체인에 따로 건다.
# 클라우드 콘솔의 보안 목록(Security List)에도 같은 규칙을 넣어 이중으로 막는다.
set -euo pipefail
cd "$(dirname "$0")"
set -a; . env/judge.env; set +a
ALLOW_PULL=${1:-}

ufw --force reset >/dev/null
ufw default deny incoming
ufw default deny outgoing
ufw allow from "$ADMIN_CIDR" to any port 22 proto tcp
ufw allow out to "$API_PRIVATE_IP" port 6379 proto tcp
ufw allow out 53
if [ "$ALLOW_PULL" = "--allow-pull" ]; then
  ufw allow out 443/tcp
  echo "이미지 받기용 443 허용. 끝나면 인자 없이 다시 실행하세요."
fi
ufw --force enable

# 컨테이너(워커 포함)에서 나가는 통신: Redis 와 이미 연결된 응답만 허용하고 나머지는 차단
iptables -F DOCKER-USER
iptables -A DOCKER-USER -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
iptables -A DOCKER-USER -p tcp -d "$API_PRIVATE_IP" --dport 6379 -j RETURN
iptables -A DOCKER-USER -p udp --dport 53 -j RETURN
iptables -A DOCKER-USER -i docker0 -j DROP
iptables -A DOCKER-USER -i br-judge -j DROP
iptables -A DOCKER-USER -j RETURN

# 재부팅 후에도 유지(iptables-persistent 패키지 필요)
if command -v netfilter-persistent >/dev/null; then netfilter-persistent save; fi
ufw status verbose
