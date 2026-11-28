import { useEffect, useState } from 'react';
import {
  BsBellFill, BsCalendar2CheckFill, BsCalendarEvent, BsCloudCheckFill, BsExclamationOctagonFill, BsHearts, BsPeopleFill,
} from 'react-icons/bs';
import { api } from '../api.js';
import { Badge, TABLA, THEAD, Tarjeta, useAlerta } from '../ui.jsx';

function Kpi({ href, titulo, valor, Icono, color }) {
  return (
    <a href={href} className="block rounded-[14px] border-l-[5px] bg-white p-4 shadow-[0_4px_14px_rgba(0,0,0,0.05)] transition hover:-translate-y-[3px]" style={{ borderLeftColor: color }}>
      <div className="flex items-center justify-between">
        <div>
          <span className="text-sm font-bold text-[#6c757d]">{titulo}</span>
          <h2 className="mt-1 text-3xl font-bold">{valor}</h2>
        </div>
        <Icono className="text-5xl opacity-75" style={{ color }} />
      </div>
    </a>
  );
}

export default function Inicio({ usuario }) {
  const mostrarAlerta = useAlerta();
  const [datos, setDatos] = useState({ tutores: [], mascotas: [], citas: [], recordatorios: [] });
  const [salud, setSalud] = useState(null);
  const [recursos, setRecursos] = useState(null);
  const p = usuario.permisos;
  const puede = (perm) => usuario.es_admin || p.has(perm);

  useEffect(() => {
    // Cada lista solo se pide si el rol tiene permiso (Recepción, por ejemplo, no ve fichas)
    const pedir = (perm, ruta) => (puede(perm) ? api(ruta) : Promise.resolve([]));
    Promise.all([
      pedir('clinica.view_tutor', '/api/tutores/'), pedir('clinica.view_mascota', '/api/mascotas/'),
      pedir('clinica.view_citamedica', '/api/citas/'), pedir('clinica.view_recordatoriopreventivo', '/api/recordatorios/'),
    ]).then(([tutores, mascotas, citas, recordatorios]) => setDatos({ tutores, mascotas, citas, recordatorios }))
      .catch((e) => mostrarAlerta(e.message, 'danger'));
    api('/api/health/').then(setSalud).catch((e) => setSalud({ estado: e.status === 429 ? 'rate limit' : 'error' }));
    api('/api/recursos/').then(setRecursos).catch(() => setRecursos({ s3: false, recursos: [] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { tutores, mascotas, citas, recordatorios } = datos;
  const proximas = citas.filter((c) => c.estado === 'PROGRAMADA').slice(0, 6);
  const alertas = recordatorios.filter((r) => r.estado !== 'REALIZADO').slice(0, 5);
  const logo = recursos?.recursos.find((r) => /logo\.(png|jpe?g|svg|webp)$/i.test(r.nombre));

  return (
    <>
      <div className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Kpi href="#/tutores" titulo="TUTORES REGISTRADOS" valor={tutores.length} Icono={BsPeopleFill} color="#0d6efd" />
        <Kpi href="#/mascotas" titulo="MASCOTAS ACTIVAS" valor={mascotas.length} Icono={BsHearts} color="#198754" />
        <Kpi href="#/agenda" titulo="CITAS PROGRAMADAS" valor={citas.filter((c) => c.estado === 'PROGRAMADA').length} Icono={BsCalendar2CheckFill} color="#0dcaf0" />
        <Kpi href="#/recordatorios" titulo="ALERTAS PREVENTIVAS" valor={recordatorios.filter((r) => r.estado !== 'REALIZADO').length} Icono={BsBellFill} color="#dc3545" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Tarjeta className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h6 className="flex items-center font-bold"><BsCalendarEvent className="mr-2 text-[#0d6efd]" />Próximas Citas Médicas en Agenda</h6>
            <a href="#/agenda" className="rounded-md border border-[#0d6efd] px-2 py-1 text-sm text-[#0d6efd] hover:bg-[#0d6efd] hover:text-white">Ir al Calendario</a>
          </div>
          <table className={`${TABLA} text-sm`}>
            <thead className={THEAD}><tr><th className="p-2">Fecha / Bloque</th><th className="p-2">Paciente</th><th className="p-2">Veterinario</th><th className="p-2">Estado</th></tr></thead>
            <tbody>
              {proximas.length ? proximas.map((c) => (
                <tr key={c.id} className="border-t border-[#dee2e6]">
                  <td className="p-2"><strong>{c.fecha}</strong> <Badge variante="dark">{c.bloque_horario}</Badge></td>
                  <td className="p-2">{c.mascota_nombre}</td>
                  <td className="p-2">Dr(a). {c.veterinario_nombre}</td>
                  <td className="p-2"><Badge variante="primary">{c.estado}</Badge></td>
                </tr>
              )) : <tr><td colSpan={4} className="py-3 text-center text-[#6c757d]">No hay citas programadas pendientes.</td></tr>}
            </tbody>
          </table>
        </Tarjeta>

        <Tarjeta className="lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h6 className="flex items-center font-bold"><BsExclamationOctagonFill className="mr-2 text-[#dc3545]" />Vacunas y Controles Pendientes</h6>
            <a href="#/recordatorios" className="rounded-md border border-[#dc3545] px-2 py-1 text-sm text-[#dc3545] hover:bg-[#dc3545] hover:text-white">Gestionar</a>
          </div>
          <div className="flex flex-col gap-2">
            {alertas.length ? alertas.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded border border-[#dee2e6] bg-[#f8f9fa] p-2">
                <div>
                  <strong className="text-sm">{r.mascota_nombre}</strong> - <span className="text-sm">{r.descripcion}</span><br />
                  <small className="text-[#6c757d]">Fecha: {r.fecha_programada} | Tutor: {r.tutor_nombre}</small>
                </div>
                <Badge variante={r.nivel_alerta === 'ATRASADO' ? 'danger' : 'warning'}>{r.nivel_alerta}</Badge>
              </div>
            )) : <div className="py-3 text-center text-sm text-[#6c757d]">Sin alertas preventivas pendientes.</div>}
          </div>
        </Tarjeta>
      </div>

      {/* Evaluación 4: estado de la arquitectura AWS y recursos servidos desde S3 */}
      <Tarjeta className="mt-6">
        <div className="mb-3 flex items-center gap-3">
          {logo && <img src={logo.url} alt="Logo (S3, URL prefirmada)" className="h-10 w-10 rounded object-contain" />}
          <h6 className="flex items-center font-bold"><BsCloudCheckFill className="mr-2 text-[#0d9488]" />Infraestructura AWS</h6>
        </div>
        <div className="grid gap-4 text-sm md:grid-cols-2">
          <ul className="space-y-1">
            <li>API (EC2 backend vía API Gateway): <b>{salud ? salud.estado : '…'}</b></li>
            <li>Base de datos (Amazon RDS PostgreSQL): <b>{salud?.base_datos ?? '…'}</b></li>
            <li>Almacenamiento (Amazon S3): <b>{recursos ? (recursos.s3 ? 'conectado' : 'desactivado (modo local)') : '…'}</b></li>
          </ul>
          <div>
            <p className="mb-1 text-[#6c757d]">Archivos de <code>publico/</code> en S3 (enlaces que expiran en {recursos?.expira_en_segundos ? Math.round(recursos.expira_en_segundos / 60) : '…'} min):</p>
            {recursos && recursos.recursos.length === 0 && <p className="text-[#6c757d]">Sin recursos.</p>}
            {recursos?.recursos.map((r) => (
              <a key={r.nombre} href={r.url} target="_blank" rel="noopener noreferrer" className="block truncate text-[#0d6efd] underline">{r.nombre}</a>
            ))}
          </div>
        </div>
      </Tarjeta>
    </>
  );
}
