import { useCallback, useEffect, useState } from 'react';
import {
  BsCalendarPlus, BsCalendarRange, BsCheckCircleFill, BsChevronLeft, BsChevronRight, BsClock, BsClockFill,
  BsClockHistory, BsTrash, BsXLg,
} from 'react-icons/bs';
import { api } from '../api.js';
import { Badge, Boton, Campo, INPUT, INPUT_BASE, Modal, TABLA, THEAD, Tarjeta, formatearFecha, hoyISO, useAlerta } from '../ui.jsx';

const disponibilidad = (vetId, fecha) => api(`/api/citas/disponibilidad/?veterinario_id=${vetId}&fecha=${fecha}`);

function sumarDias(iso, dias) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return d.toISOString().split('T')[0];
}

export default function Agenda() {
  const mostrarAlerta = useAlerta();
  const [citas, setCitas] = useState([]);
  const [mascotas, setMascotas] = useState([]);
  const [vets, setVets] = useState([]);
  const [calVet, setCalVet] = useState('');
  const [calFecha, setCalFecha] = useState(hoyISO());
  const [bloques, setBloques] = useState([]);
  const [semana, setSemana] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState('');
  // Modal de reserva
  const [abierto, setAbierto] = useState(false);
  const [cita, setCita] = useState({ veterinario: '', fecha: '', bloque_horario: '', mascota: '', motivo: '' });
  const [bloquesModal, setBloquesModal] = useState([]);

  const cargarAgenda = useCallback(async () => {
    try {
      const [listaCitas, listaMascotas, listaVets] = await Promise.all([api('/api/citas/'), api('/api/mascotas/'), api('/api/veterinarios/')]);
      const activos = listaVets.filter((v) => v.activo);
      setCitas(listaCitas);
      setMascotas(listaMascotas);
      setVets(activos);
      setCalVet((actual) => actual || (activos[0] ? String(activos[0].id) : ''));
    } catch (e) {
      mostrarAlerta(e.message, 'danger');
    }
  }, [mostrarAlerta]);

  useEffect(() => {
    cargarAgenda();
  }, [cargarAgenda]);

  // Tablero del día + ocupación de 7 días (usa la disponibilidad real de la API: respeta el horario del profesional)
  useEffect(() => {
    if (!calVet || !calFecha) return;
    let vigente = true;
    (async () => {
      try {
        const dias = Array.from({ length: 7 }, (_, i) => sumarDias(calFecha, i));
        const resultados = await Promise.all(dias.map((d) => disponibilidad(calVet, d)));
        if (!vigente) return;
        setBloques(resultados[0]);
        setSemana(dias.map((iso, i) => ({ iso, libres: resultados[i].filter((b) => b.disponible).length })));
      } catch (e) {
        mostrarAlerta(e.message, 'danger');
      }
    })();
    return () => { vigente = false; };
  }, [calVet, calFecha, citas, mostrarAlerta]);

  // Bloques disponibles dentro del modal
  useEffect(() => {
    if (!abierto || !cita.veterinario || !cita.fecha) return;
    disponibilidad(cita.veterinario, cita.fecha).then((lista) => {
      setBloquesModal(lista);
      setCita((c) => {
        const elegido = lista.find((b) => b.codigo === c.bloque_horario && b.disponible);
        const primero = lista.find((b) => b.disponible);
        return { ...c, bloque_horario: elegido ? elegido.codigo : primero ? primero.codigo : '' };
      });
    }).catch((e) => mostrarAlerta(e.message, 'danger'));
  }, [abierto, cita.veterinario, cita.fecha, mostrarAlerta]);

  function abrirModalCitaRapida(bloque) {
    setCita({ veterinario: calVet, fecha: calFecha, bloque_horario: bloque, mascota: mascotas[0] ? String(mascotas[0].id) : '', motivo: '' });
    setAbierto(true);
  }

  async function agendar(e) {
    e.preventDefault();
    try {
      await api('/api/citas/', { method: 'POST', body: { ...cita, estado: 'PROGRAMADA' } });
      setAbierto(false);
      mostrarAlerta('Cita agendada exitosamente.');
      cargarAgenda();
    } catch (err) {
      mostrarAlerta(`Conflicto de Horario: ${err.message}`, 'danger');
    }
  }

  async function cambiarEstadoCita(id, estado) {
    try {
      await api(`/api/citas/${id}/`, { method: 'PATCH', body: { estado } });
      mostrarAlerta('Estado de cita actualizado.');
      cargarAgenda();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  async function eliminarCita(id) {
    if (!window.confirm('¿Confirmas la eliminación de esta cita?')) return;
    try {
      await api(`/api/citas/${id}/`, { method: 'DELETE' });
      mostrarAlerta('Cita eliminada.', 'warning');
      cargarAgenda();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  const citasDelDia = citas.filter((c) => String(c.veterinario) === String(calVet) && c.fecha === calFecha && c.estado !== 'CANCELADA');
  const libresHoy = bloques.filter((b) => b.disponible).length;
  const filtradas = citas.filter((c) => !filtroEstado || c.estado === filtroEstado);
  const opcionesVets = vets.map((v) => <option key={v.id} value={v.id}>Dr(a). {v.nombre_completo} - {v.especialidad}</option>);

  return (
    <>
      <Tarjeta className="mb-6">
        <div className="grid items-end gap-3 md:grid-cols-12">
          <label className="md:col-span-4">
            <span className="mb-1 block text-xs font-bold uppercase text-[#6c757d]">1. Seleccionar Profesional Veterinario</span>
            <select className={`${INPUT} font-semibold`} value={calVet} onChange={(e) => setCalVet(e.target.value)}>{opcionesVets}</select>
          </label>
          <div className="md:col-span-3">
            <span className="mb-1 block text-xs font-bold uppercase text-[#6c757d]">2. Fecha de Consulta</span>
            <div className="flex">
              <button type="button" onClick={() => setCalFecha(sumarDias(calFecha, -1))} className="rounded-l-md border border-[#6c757d] px-3 text-[#6c757d] hover:bg-[#6c757d] hover:text-white" aria-label="Día anterior"><BsChevronLeft /></button>
              <input type="date" className={`${INPUT} rounded-none text-center font-semibold`} value={calFecha} onChange={(e) => setCalFecha(e.target.value)} />
              <button type="button" onClick={() => setCalFecha(sumarDias(calFecha, 1))} className="rounded-r-md border border-[#6c757d] px-3 text-[#6c757d] hover:bg-[#6c757d] hover:text-white" aria-label="Día siguiente"><BsChevronRight /></button>
            </div>
          </div>
          <div className="rounded-lg border border-[#dee2e6] bg-[#f8f9fa] p-2 text-center text-sm font-semibold md:col-span-3">
            {!calVet ? 'Sin profesionales activos' : libresHoy > 0
              ? <span className="inline-flex items-center gap-1 text-[#198754]"><BsCheckCircleFill /> {libresHoy} de {bloques.length} bloques libres</span>
              : <span className="text-[#dc3545]">Agenda Completa</span>}
          </div>
          <Boton variante="success" className="w-full md:col-span-2" onClick={() => abrirModalCitaRapida('09:00')} disabled={!calVet}><BsCalendarPlus /> Nueva Cita</Boton>
        </div>
      </Tarjeta>

      <Tarjeta className="mb-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h6 className="flex items-center font-bold"><BsClockHistory className="mr-2 text-[#198754]" />Tablero Dinámico de Disponibilidad Horaria por Profesional</h6>
            <small className="text-[#6c757d]">Haz clic en un bloque <Badge variante="success">DISPONIBLE</Badge> para reservar la hora.</small>
          </div>
          <div className="flex gap-2 text-xs font-bold">
            <span className="rounded-md border border-[#198754] bg-[#d1e7dd] px-3 py-2 text-[#198754]">Libre</span>
            <span className="rounded-md border border-[#0d6efd] bg-[#cfe2ff] px-3 py-2 text-[#0d6efd]">Reservado</span>
            <span className="rounded-md border border-[#6c757d] bg-[#e2e3e5] px-3 py-2 text-[#6c757d]">Completada</span>
          </div>
        </div>
        {!calVet ? (
          <p className="py-6 text-center text-[#6c757d]">Registra un Médico Veterinario activo para ver su calendario.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {bloques.map((b) => {
              const c = citasDelDia.find((x) => x.bloque_horario === b.codigo);
              if (!c && !b.disponible) {
                return (
                  <div key={b.codigo} className="flex flex-col justify-between rounded-lg border-2 border-[#dee2e6] bg-[#f8f9fa] p-3">
                    <div>
                      <div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-1 font-bold text-[#6c757d]"><BsClock /> {b.etiqueta}</span><Badge>NO ATIENDE</Badge></div>
                      <p className="mb-3 text-sm text-[#6c757d]">Fuera del horario del profesional.</p>
                    </div>
                    <Boton chico variante="secondary" className="w-full" disabled>No disponible</Boton>
                  </div>
                );
              }
              if (!c) {
                return (
                  <div key={b.codigo} className="flex flex-col justify-between rounded-lg border-2 border-[#198754]/50 bg-[#d1e7dd]/30 p-3">
                    <div>
                      <div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-1 font-bold"><BsClock /> {b.etiqueta}</span><Badge variante="success">DISPONIBLE</Badge></div>
                      <p className="mb-3 text-sm text-[#6c757d]">Horario habilitado para reserva.</p>
                    </div>
                    <Boton chico variante="success" className="w-full" onClick={() => abrirModalCitaRapida(b.codigo)}>Agendar Bloque</Boton>
                  </div>
                );
              }
              const completada = c.estado === 'COMPLETADA';
              const color = completada ? '#6c757d' : '#0d6efd';
              return (
                <div key={b.codigo} className="flex flex-col justify-between rounded-lg border-2 bg-white p-3 shadow-sm" style={{ borderColor: color }}>
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1 font-bold" style={{ color }}><BsClockFill /> {b.etiqueta}</span>
                      <Badge variante={completada ? 'secondary' : 'primary'}>{c.estado}</Badge>
                    </div>
                    <div className="font-bold">{c.mascota_nombre}</div>
                    <div className="mb-1 text-sm text-[#6c757d]">Tutor: {c.tutor_nombre}</div>
                    <div className="mb-2 rounded border border-[#dee2e6] bg-[#f8f9fa] p-1 text-sm"><strong>Motivo:</strong> {c.motivo}</div>
                  </div>
                  <div className="mt-2 flex gap-1">
                    {!completada ? (
                      <>
                        <a href={`#/fichas?cita_id=${c.id}&mascota_id=${c.mascota}&vet_id=${c.veterinario}`}
                          className="flex-grow rounded-md bg-[#0d6efd] px-2 py-1 text-center text-sm font-semibold text-white hover:bg-[#0b5ed7]">Atender Ficha</a>
                        <Boton chico variante="outline-danger" onClick={() => cambiarEstadoCita(c.id, 'CANCELADA')} title="Cancelar cita"><BsXLg /></Boton>
                      </>
                    ) : <span className="w-full rounded-md bg-[#d1e7dd] py-2 text-center text-xs font-bold text-[#198754]">Atención Finalizada</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Tarjeta>

      <div className="grid gap-6 lg:grid-cols-12">
        <Tarjeta className="lg:col-span-5">
          <h6 className="mb-4 flex items-center font-bold"><BsCalendarRange className="mr-2 text-[#0d6efd]" />Ocupación de la Semana (7 Días)</h6>
          <div className="flex flex-col gap-2">
            {semana.map(({ iso, libres }) => {
              const ocup = citas.filter((c) => String(c.veterinario) === String(calVet) && c.fecha === iso && c.estado !== 'CANCELADA').length;
              const total = libres + ocup;
              const pct = total > 0 ? Math.round((ocup / total) * 100) : 0;
              const barra = total > 0 && libres === 0 ? 'bg-[#dc3545]' : pct >= 57 ? 'bg-[#ffc107]' : 'bg-[#198754]';
              const nombre = new Date(`${iso}T12:00:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'short' });
              return (
                <button type="button" key={iso} onClick={() => setCalFecha(iso)}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#dee2e6] bg-[#f8f9fa] p-2 text-left hover:bg-[#e9ecef]">
                  <div>
                    <strong className="text-sm capitalize">{nombre}</strong>
                    <div className="text-xs text-[#6c757d]">{total === 0 ? 'No atiende este día' : `${ocup} reservadas / ${libres} libres`}</div>
                  </div>
                  <div className="h-2 w-1/2 overflow-hidden rounded-full bg-[#e9ecef]"><div className={`h-full ${barra}`} style={{ width: `${pct}%` }} /></div>
                  <Badge variante={iso === calFecha ? 'dark' : 'secondary'}>{iso === calFecha ? 'Activo' : 'Ver'}</Badge>
                </button>
              );
            })}
          </div>
        </Tarjeta>

        <Tarjeta className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h6 className="font-bold">Listado General de Citas</h6>
            <select className={`${INPUT_BASE} w-auto py-1 text-sm`} value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
              <option value="">Todos los Estados</option>
              <option value="PROGRAMADA">Programadas</option>
              <option value="COMPLETADA">Completadas</option>
              <option value="CANCELADA">Canceladas</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className={TABLA}>
              <thead className={THEAD}>
                <tr>{['Fecha y Bloque', 'Mascota / Tutor', 'Veterinario', 'Motivo', 'Estado'].map((h) => <th key={h} className="p-2">{h}</th>)}<th className="p-2 text-right">Acciones</th></tr>
              </thead>
              <tbody>
                {filtradas.map((c) => (
                  <tr key={c.id} className="border-t border-[#dee2e6] hover:bg-black/[0.03]">
                    <td className="p-2 font-bold">{formatearFecha(c.fecha)} <Badge variante="dark">{c.bloque_horario}</Badge></td>
                    <td className="p-2"><strong>{c.mascota_nombre}</strong><br /><small className="text-[#6c757d]">{c.tutor_nombre}</small></td>
                    <td className="p-2">Dr(a). {c.veterinario_nombre}</td>
                    <td className="p-2">{c.motivo}</td>
                    <td className="p-2"><Badge variante={c.estado === 'PROGRAMADA' ? 'primary' : c.estado === 'COMPLETADA' ? 'success' : 'secondary'}>{c.estado}</Badge></td>
                    <td className="p-2 text-right"><Boton chico variante="outline-danger" onClick={() => eliminarCita(c.id)} title="Eliminar"><BsTrash /></Boton></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      </div>

      <Modal abierto={abierto} color="bg-[#198754]" titulo="Confirmar Reserva de Bloque Horario" alCerrar={() => setAbierto(false)} onSubmit={agendar}
        pie={<><Boton chico variante="secondary" onClick={() => setAbierto(false)}>Cancelar</Boton><Boton chico variante="success" type="submit">Confirmar Agendamiento</Boton></>}>
        <Campo etiqueta="Médico Veterinario">
          <select className={INPUT} required value={cita.veterinario} onChange={(e) => setCita({ ...cita, veterinario: e.target.value })}>{opcionesVets}</select>
        </Campo>
        <div className="grid grid-cols-2 gap-2">
          <Campo etiqueta="Fecha"><input type="date" className={INPUT} required value={cita.fecha} onChange={(e) => setCita({ ...cita, fecha: e.target.value })} /></Campo>
          <Campo etiqueta="Bloque Horario">
            <select className={INPUT} required value={cita.bloque_horario} onChange={(e) => setCita({ ...cita, bloque_horario: e.target.value })}>
              {bloquesModal.map((b) => <option key={b.codigo} value={b.codigo} disabled={!b.disponible}>{b.etiqueta} {b.disponible ? '(Disponible)' : '(OCUPADO)'}</option>)}
            </select>
          </Campo>
        </div>
        <p className="mb-2 text-sm font-semibold text-[#198754]">{bloquesModal.filter((b) => b.disponible).length} bloques libres el {cita.fecha}.</p>
        <Campo etiqueta="Paciente (Mascota)">
          <select className={INPUT} required value={cita.mascota} onChange={(e) => setCita({ ...cita, mascota: e.target.value })}>
            {mascotas.map((m) => <option key={m.id} value={m.id}>{m.nombre} (Tutor: {m.tutor_nombre})</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Motivo de la Consulta"><input className={INPUT} required value={cita.motivo} onChange={(e) => setCita({ ...cita, motivo: e.target.value })} /></Campo>
      </Modal>
    </>
  );
}
