import { useCallback, useEffect, useState } from 'react';
import {
  BsBellFill, BsBoxArrowInRight, BsBoxArrowRight, BsCalendarWeekFill, BsClipboard2PulseFill, BsCodeSlash,
  BsExclamationTriangleFill, BsGrid1X2Fill, BsHeartPulseFill, BsHearts, BsList, BsLockFill, BsPeopleFill,
  BsPersonBadgeFill, BsPersonCheckFill, BsPersonFill, BsSliders, BsXLg,
} from 'react-icons/bs';
import { api, haySesionGuardada, login, logout, onSesionExpirada } from './api.js';
import Agenda from './pages/Agenda.jsx';
import Fichas from './pages/Fichas.jsx';
import Inicio from './pages/Inicio.jsx';
import Mascotas from './pages/Mascotas.jsx';
import Recordatorios from './pages/Recordatorios.jsx';
import Tutores from './pages/Tutores.jsx';
import Veterinarios from './pages/Veterinarios.jsx';
import { ProveedorAlerta } from './ui.jsx';

const BACKEND = ((window.PETCARE_CONFIG && (window.PETCARE_CONFIG.BACKEND_URL || window.PETCARE_CONFIG.API_URL)) || '').replace(/\/$/, '');

// Mismas secciones, títulos e íconos que el menú de la Evaluación 3 (base.html)
const SECCIONES = [
  { clave: 'inicio', texto: 'Resumen General', titulo: 'Resumen Operativo de la Clínica', icono: BsGrid1X2Fill, Pagina: Inicio, grupo: 'Menú Principal' },
  { clave: 'tutores', texto: 'Tutores', titulo: 'Directorio y Administración de Tutores', icono: BsPeopleFill, Pagina: Tutores, permiso: 'clinica.view_tutor', grupo: 'Menú Principal' },
  { clave: 'mascotas', texto: 'Mascotas', titulo: 'Registro Clínico de Mascotas (Pacientes)', icono: BsHearts, Pagina: Mascotas, permiso: 'clinica.view_mascota', grupo: 'Menú Principal' },
  { clave: 'veterinarios', texto: 'Equipo Veterinario', titulo: 'Equipo Médico Veterinario y Disponibilidad', icono: BsPersonBadgeFill, Pagina: Veterinarios, permiso: 'clinica.view_veterinario', grupo: 'Menú Principal' },
  { clave: 'agenda', texto: 'Agenda de Citas', titulo: 'Calendario Veterinario Dinámico y Disponibilidad', icono: BsCalendarWeekFill, Pagina: Agenda, permiso: 'clinica.view_citamedica', grupo: 'Operación Clínica' },
  { clave: 'fichas', texto: 'Fichas Clínicas', titulo: 'Historial de Fichas Médicas Clínicas y Recetas', icono: BsClipboard2PulseFill, Pagina: Fichas, permiso: 'clinica.view_fichaclinica', grupo: 'Operación Clínica' },
  { clave: 'recordatorios', texto: 'Vacunas y Controles', titulo: 'Módulo de Vacunación y Controles Preventivos', icono: BsBellFill, Pagina: Recordatorios, permiso: 'clinica.view_recordatoriopreventivo', grupo: 'Operación Clínica' },
];

// Rutas con hash: #/agenda, #/fichas?cita_id=3&mascota_id=1&vet_id=2
function leerRuta() {
  const [ruta, consulta = ''] = window.location.hash.replace(/^#\/?/, '').split('?');
  return { ruta: ruta || 'inicio', params: new URLSearchParams(consulta) };
}

function Login({ alEntrar }) {
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await login(usuario, clave);
      setClave('');
      await alEntrar();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#0f766e] via-[#0d9488] to-[#115e59] p-4">
      <div className="w-full max-w-[440px] overflow-hidden rounded-[1.2rem] shadow-[0_20px_40px_rgba(0,0,0,0.3)]">
        <div className="bg-[#042f2e] p-8 text-center text-white">
          <BsHeartPulseFill className="mx-auto text-5xl text-[#0dcaf0]" />
          <h3 className="mt-2 text-2xl font-bold">PetCare Veterinaria</h3>
          <p className="text-sm text-white/50">Plataforma de Gestión Clínica y Agenda Médica</p>
        </div>
        <form onSubmit={enviar} className="bg-white p-6">
          {error && (
            <div role="alert" className="mb-3 flex items-center gap-2 rounded-md border border-[#f1aeb5] bg-[#f8d7da] px-3 py-2 text-sm text-[#58151c]">
              <BsExclamationTriangleFill /> {error}
            </div>
          )}
          <label className="mb-1 block text-sm font-semibold" htmlFor="usuario">Nombre de Usuario</label>
          <div className="mb-4 flex">
            <span className="flex items-center rounded-l-md border border-r-0 border-[#dee2e6] bg-[#f8f9fa] px-3"><BsPersonFill /></span>
            <input id="usuario" autoComplete="username" placeholder="Ingresa tu usuario" required autoFocus value={usuario} onChange={(e) => setUsuario(e.target.value)}
              className="w-full rounded-r-md border border-[#dee2e6] px-3 py-2 focus:border-[#86b7fe] focus:outline-none" />
          </div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="clave">Contraseña</label>
          <div className="mb-6 flex">
            <span className="flex items-center rounded-l-md border border-r-0 border-[#dee2e6] bg-[#f8f9fa] px-3"><BsLockFill /></span>
            <input id="clave" type="password" autoComplete="current-password" placeholder="••••••••" required value={clave} onChange={(e) => setClave(e.target.value)}
              className="w-full rounded-r-md border border-[#dee2e6] px-3 py-2 focus:border-[#86b7fe] focus:outline-none" />
          </div>
          <button disabled={enviando} className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0f766e] py-2 font-bold text-white hover:bg-[#115e59] disabled:opacity-60">
            <BsBoxArrowInRight /> {enviando ? 'Ingresando…' : 'Ingresar al Sistema'}
          </button>
          <p className="mt-3 text-center text-[11px] text-[#6c757d]">Autenticación con token JWT</p>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [usuario, setUsuario] = useState(null);
  const [iniciando, setIniciando] = useState(true);
  const [{ ruta, params }, setRuta] = useState(leerRuta());
  const [menuAbierto, setMenuAbierto] = useState(false);

  const cargarUsuario = useCallback(async () => {
    const yo = await api('/api/auth/me/');
    setUsuario({ ...yo, permisos: new Set(yo.permisos) });
  }, []);

  useEffect(() => {
    onSesionExpirada(() => setUsuario(null));
    const alCambiar = () => {
      setRuta(leerRuta());
      setMenuAbierto(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', alCambiar);
    (haySesionGuardada() ? cargarUsuario().catch(() => setUsuario(null)) : Promise.resolve()).finally(() => setIniciando(false));
    return () => window.removeEventListener('hashchange', alCambiar);
  }, [cargarUsuario]);

  if (iniciando) return <div className="p-10 text-center text-[#6c757d]">Cargando…</div>;
  if (!usuario) return <Login alEntrar={cargarUsuario} />;

  const visibles = SECCIONES.filter((s) => !s.permiso || usuario.es_admin || usuario.permisos.has(s.permiso));
  const actual = visibles.find((s) => s.clave === ruta) || visibles[0];
  const Pagina = actual.Pagina;

  async function salir() {
    await logout();
    setUsuario(null);
    window.location.hash = '';
  }

  const enlace = (s) => (
    <a key={s.clave} href={`#/${s.clave}`}
      className={`mb-1.5 flex items-center rounded-[10px] px-4 py-3 font-medium transition ${actual.clave === s.clave
        ? 'bg-[#0d9488] font-semibold text-white shadow-[0_4px_12px_rgba(13,148,136,0.3)]'
        : 'text-[#94a3b8] hover:bg-white/5 hover:text-white'}`}>
      <s.icono className={`mr-3 text-lg ${actual.clave === s.clave ? 'text-white' : 'text-[#cbd5e1]'}`} /> {s.texto}
    </a>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] font-[Segoe_UI,system-ui,sans-serif] text-[#212529]">
      {menuAbierto && <div className="fixed inset-0 z-[1040] bg-black/50 lg:hidden" onClick={() => setMenuAbierto(false)} />}

      <aside className={`fixed left-0 top-0 z-[1050] flex min-h-screen w-[270px] flex-col bg-[#042f2e] text-white transition-transform duration-300 lg:translate-x-0 ${menuAbierto ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-white/10 bg-[#02201f] p-6">
          <div className="flex items-center">
            <BsHeartPulseFill className="mr-2 text-3xl text-[#0dcaf0]" />
            <div>
              <h5 className="text-lg font-bold">PetCare</h5>
              <small className="text-xs text-white/50">Gestión Clínica Veterinaria</small>
            </div>
          </div>
          <button className="lg:hidden" onClick={() => setMenuAbierto(false)} aria-label="Cerrar menú"><BsXLg /></button>
        </div>

        <nav className="flex-grow px-3 py-4">
          {['Menú Principal', 'Operación Clínica'].map((grupo, i) => (
            <div key={grupo}>
              <small className={`mb-2 block px-3 text-[0.65rem] uppercase tracking-[1.2px] text-white/50 ${i ? 'mt-6' : ''}`}>{grupo}</small>
              {visibles.filter((s) => s.grupo === grupo).map(enlace)}
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          {usuario.es_staff && (
            <a href={`${BACKEND}/admin/`} target="_blank" rel="noopener noreferrer"
              className="mb-2 flex w-full items-center justify-center gap-1 rounded-md bg-[#ffc107] py-1 text-sm font-semibold text-black">
              <BsSliders /> Panel Django Admin
            </a>
          )}
          <a href={`${BACKEND}/api/docs/`} target="_blank" rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-1 rounded-md bg-[#212529] py-1 text-sm text-white">
            <BsCodeSlash /> API Docs
          </a>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:ml-[270px]">
        <header className="flex items-center justify-between border-b border-[#e2e8f0] bg-white px-4 py-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] md:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-md border border-[#6c757d] px-2 py-1 text-xl text-[#6c757d] lg:hidden" onClick={() => setMenuAbierto(true)} aria-label="Abrir menú"><BsList /></button>
            <h5 className="text-lg font-bold">{actual.titulo}</h5>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 rounded-full bg-[#cff4fc] px-3 py-2 text-xs sm:inline-flex">
              <BsPersonCheckFill /> Sesión: <strong>{usuario.nombre}</strong>
            </span>
            <button onClick={salir} className="inline-flex items-center gap-1 rounded-md border border-[#dc3545] px-2 py-1 text-sm font-semibold text-[#dc3545] hover:bg-[#dc3545] hover:text-white">
              <BsBoxArrowRight /> <span className="hidden md:inline">Cerrar Sesión</span>
            </button>
          </div>
        </header>

        <main className="flex-grow p-3 md:p-6">
          <ProveedorAlerta key={actual.clave}>
            <Pagina key={actual.clave} usuario={usuario} params={params} />
          </ProveedorAlerta>
        </main>
      </div>
    </div>
  );
}
