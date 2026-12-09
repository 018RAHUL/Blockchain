import {Routes,Route,Navigate} from 'react-router-dom';
import Landing from './pages/Landing'; import Login from './pages/Login'; import Dashboard from './pages/Dashboard';
import Agreements from './pages/Agreements'; import Activity from './pages/Activity'; import Admin from './pages/Admin';
import NotFound from './pages/NotFound'; import AppLayout from './layouts/AppLayout'; import ProtectedRoute from './components/ProtectedRoute';
export default function App(){return <Routes>
<Route path="/" element={<Landing/>}/><Route path="/login" element={<Login/>}/>
<Route element={<ProtectedRoute><AppLayout/></ProtectedRoute>}>
<Route path="/app" element={<Navigate to="/app/dashboard" replace/>}/>
<Route path="/app/dashboard" element={<Dashboard/>}/><Route path="/app/agreements" element={<Agreements/>}/><Route path="/app/activity" element={<Activity/>}/>
</Route>
<Route element={<ProtectedRoute admin><AppLayout/></ProtectedRoute>}><Route path="/admin" element={<Admin/>}/></Route>
<Route path="*" element={<NotFound/>}/></Routes>}
