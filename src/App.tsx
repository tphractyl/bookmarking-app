import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Sessions from './pages/Sessions';
import Visualize from './pages/Visualize';
import Settings from './pages/Settings';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Sessions />} />
          <Route path="visualize" element={<Visualize />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
