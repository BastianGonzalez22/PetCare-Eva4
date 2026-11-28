import { useCallback, useEffect, useState } from 'react';
import { BsCheck2Circle, BsEnvelopeCheck, BsEyedropper, BsPencil, BsTrash } from 'react-icons/bs';
import { api } from '../api.js';
import { Badge, Boton, Campo, INPUT, TABLA, THEAD, Tarjeta, formatearFecha, hoyISO, useAlerta } from '../ui.jsx';

const COLORES = { ATRASADO: 'danger', PROXIMO: 'warning', AL_DIA: 'info', COMPLETADO: 'success' };

export default function Recordatorios() {
  const mostrarAlerta = useAlerta();
  const [recs, setRecs] = useState([]);
  const [mascotas, setMascotas] = useState([]);
  const vacio = () => ({ mascota: mascotas[0] ? String(mascotas[0].id) : '', tipo: 'VACUNA', descripcion: '', fecha_programada: hoyISO() });
  const [form, setForm] = useState({ mascota: '', tipo: 'VACUNA', descripcion: '', fecha_programada: hoyISO() });
  const [editandoRecId, setEditandoRecId] = useState(null);

  const cargarRecordatorios = useCallback(async () => {
    try {
      const [recordatorios, listaMascotas] = await Promise.all([api('/api/recordatorios/'), api('/api/mascotas/')]);
      setRecs(recordatorios);
      setMascotas(listaMascotas);
      setForm((f) => (f.mascota || !listaMascotas[0] ? f : { ...f, mascota: String(listaMascotas[0].id) }));
    } catch (e) {
      mostrarAlerta(e.message, 'danger');
    }
  }, [mostrarAlerta]);

  useEffect(() => {
    cargarRecordatorios();
  }, [cargarRecordatorios]);

  const campo = (n) => ({ value: form[n], onChange: (e) => setForm({ ...form, [n]: e.target.value }) });

  async function guardar(e) {
    e.preventDefault();
    try {
      if (editandoRecId) {
        await api(`/api/recordatorios/${editandoRecId}/`, { method: 'PATCH', body: form });
        cancelarEdicionRec();
        mostrarAlerta('Recordatorio actualizado.');
      } else {
        await api('/api/recordatorios/', { method: 'POST', body: { ...form, estado: 'PENDIENTE' } });
        setForm(vacio());
        mostrarAlerta('Recordatorio programado.');
      }
      cargarRecordatorios();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  function editarRec(r) {
    setEditandoRecId(r.id);
    setForm({ mascota: String(r.mascota), tipo: r.tipo, descripcion: r.descripcion, fecha_programada: r.fecha_programada });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelarEdicionRec() {
    setEditandoRecId(null);
    setForm(vacio());
  }

  async function estadoRec(id, estado) {
    try {
      await api(`/api/recordatorios/${id}/`, { method: 'PATCH', body: { estado } });
      mostrarAlerta('Estado actualizado.');
      cargarRecordatorios();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  async function eliminarRec(id) {
    if (!window.confirm('¿Confirmas la eliminación de este recordatorio?')) return;
    try {
      await api(`/api/recordatorios/${id}/`, { method: 'DELETE' });
      mostrarAlerta('Recordatorio eliminado.', 'warning');
      cargarRecordatorios();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Tarjeta className="self-start">
        <h6 className="mb-4 flex items-center font-bold"><BsEyedropper className="mr-2 text-[#ffc107]" />{editandoRecId ? 'Editando Recordatorio' : 'Programar Vacuna o Control'}</h6>
        <form onSubmit={guardar}>
          <Campo etiqueta="Paciente (Mascota)">
            <select className={INPUT} required {...campo('mascota')}>
              {mascotas.map((m) => <option key={m.id} value={m.id}>{m.nombre} (Tutor: {m.tutor_nombre})</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Categoría Preventiva">
            <select className={INPUT} {...campo('tipo')}>
              <option value="VACUNA">Vacunación</option>
              <option value="DESPARASITACION">Desparasitación</option>
              <option value="CONTROL">Control Médico Periódico</option>
            </select>
          </Campo>
          <Campo etiqueta="Vacuna o Control"><input className={INPUT} required {...campo('descripcion')} /></Campo>
          {/* Al crear se bloquea el pasado; al editar se permite conservar una fecha ya vencida */}
          <Campo etiqueta="Fecha Programada" className="mb-4"><input type="date" min={editandoRecId ? undefined : hoyISO()} className={INPUT} required {...campo('fecha_programada')} /></Campo>
          <Boton variante="warning" type="submit" className="w-full">{editandoRecId ? 'Guardar Cambios' : 'Programar Recordatorio'}</Boton>
          {editandoRecId && <Boton variante="outline-secondary" className="mt-2 w-full" onClick={cancelarEdicionRec}>Cancelar edición</Boton>}
        </form>
      </Tarjeta>

      <Tarjeta className="lg:col-span-2">
        <h6 className="mb-4 font-bold">Semáforo de Esquemas de Vacunación y Seguimiento</h6>
        <div className="overflow-x-auto">
          <table className={TABLA}>
            <thead className={THEAD}>
              <tr>{['Fecha Límite', 'Semáforo', 'Mascota / Tutor', 'Prestación Preventiva', 'Estado'].map((h) => <th key={h} className="p-2">{h}</th>)}<th className="p-2 text-right">Acciones</th></tr>
            </thead>
            <tbody>
              {recs.map((r) => (
                <tr key={r.id} className="border-t border-[#dee2e6] hover:bg-black/[0.03]">
                  <td className="p-2 font-bold">{formatearFecha(r.fecha_programada)}</td>
                  <td className="p-2"><Badge variante={COLORES[r.nivel_alerta]}>{r.nivel_alerta}</Badge></td>
                  <td className="p-2"><strong>{r.mascota_nombre}</strong><br /><small className="text-[#6c757d]">{r.tutor_nombre} ({r.tutor_telefono})</small></td>
                  <td className="p-2"><Badge>{r.tipo_display}</Badge> {r.descripcion}</td>
                  <td className="p-2"><Badge variante="dark">{r.estado}</Badge></td>
                  <td className="p-2">
                    <div className="flex items-center justify-end gap-1">
                      {r.estado !== 'REALIZADO' && (
                        <>
                          <Boton chico variante="info" onClick={() => estadoRec(r.id, 'NOTIFICADO')} title="Marcar Notificado"><BsEnvelopeCheck /></Boton>
                          <Boton chico variante="success" onClick={() => estadoRec(r.id, 'REALIZADO')} title="Marcar Realizado"><BsCheck2Circle /></Boton>
                        </>
                      )}
                      <Boton chico variante="outline-primary" onClick={() => editarRec(r)} title="Editar"><BsPencil /></Boton>
                      <Boton chico variante="outline-danger" onClick={() => eliminarRec(r.id)} title="Eliminar"><BsTrash /></Boton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>
    </div>
  );
}
