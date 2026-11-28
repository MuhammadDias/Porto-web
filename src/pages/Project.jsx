import { Navigate } from 'react-router-dom';

// Legacy route: /project used to be a second, older project list. Keep old links working.
export default function Project() {
  return <Navigate to="/projects" replace />;
}
