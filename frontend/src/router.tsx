import { createBrowserRouter } from 'react-router-dom';
import { NotFoundPage } from './pages/NotFoundPage';

// 화면별 라우트는 기능 구현 회차마다 추가한다.
export const routes = [{ path: '*', element: <NotFoundPage /> }];

export const router = createBrowserRouter(routes);
