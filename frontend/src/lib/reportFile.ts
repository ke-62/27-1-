/** 센터 안내 파일명 형식: 팀번호[팀명]N회차 (예: 3[고양이]4회차). 팀번호를 모르면 비워 둔다. */
export function weeklyReportFileName(teamNumber: number | null, teamName: string, sessionNumber: number, ext = 'docx') {
  return `${teamNumber ?? ''}[${teamName}]${sessionNumber}회차.${ext}`;
}
