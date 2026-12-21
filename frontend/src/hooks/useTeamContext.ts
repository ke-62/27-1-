import { useParams } from 'react-router-dom';
import { useTeam } from './queries';

/** /teams/:teamId 아래 화면에서 현재 팀과 내 역할을 얻는다. */
export function useTeamContext() {
  const { teamId } = useParams();
  const id = Number(teamId);
  const query = useTeam(id);
  return { teamId: id, team: query.data, isTutor: query.data?.myRole === 'TUTOR', query };
}

export function useNumberParam(name: string) {
  const params = useParams();
  return Number(params[name]);
}
