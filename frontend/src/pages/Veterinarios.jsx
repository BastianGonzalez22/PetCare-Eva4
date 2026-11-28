import { useCallback, useEffect, useState } from 'react';
import { BsArrowRepeat, BsPencilSquare, BsPersonBadgeFill, BsTrash } from 'react-icons/bs';
import { api } from '../api.js';
import { Badge, Boton, Campo, INPUT, TABLA, THEAD, Tarjeta, formatearRut, useAlerta } from '../ui.jsx';

const VACIO = { rut: '', nombre_completo: '', especialidad: '', email: '', telefono: '' };

export default function Veterinarios() {
  const mostrarAlerta = useAlerta();
  const [veterinarios, setVeterinarios] = useState([]);
  const [form, setForm] = useState(VACIO);
  const [editandoId, setEditandoId] = useState(null);

  const cargarVeterinarios = useCallback(async () => {
    try {
      setVeterinarios(await api('/api/veterinarios/'));
    } catch (e) {
      mostrarAlerta(e.message, 'danger');
    }
  }, [mostrarAlerta]);

  useEffect(() => {
    cargarVeterinarios();
  }, [cargarVeterinarios]);

  const campo = (n) => ({ value: form[n], onChange: (e) => setForm({ ...form, [n]: e.target.value }) });

  function editarVet(v) {
    setForm({ rut: v.rut, nombre_completo: v.nombre_completo, especialidad: v.especialidad, email: v.email, telefono: v.telefono });
    setEditandoId(v.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelarEdicionVet() {
    setForm(VACIO);
    setEditandoId(null);
  }

  async function guardar(e) {
    e.preventDefault();
    const actual = editandoId ? veterinarios.find((x) => x.id === editandoId) : null;
    const payload = { ...form, activo: actual ? actual.activo : true };
    try {
      if (editandoId) {
        await api(`/api/veterinarios/${editandoId}/`, { method: 'PUT', body: payload });
        mostrarAlerta('Profesional actualizado correctamente.');
      } else {
        await api('/api/veterinarios/', { method: 'POST', body: payload });
        mostrarAlerta('Profesional incorporado.');
      }
      cancelarEdicionVet();
      cargarVeterinarios();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  async function toggleVet(v) {
    try {
      await api(`/api/veterinarios/${v.id}/`, { method: 'PATCH', body: { activo: !v.activo } });
      mostrarAlerta('Disponibilidad actualizada.');
      cargarVeterinarios();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  async function eliminarVet(id) {
    if (!window.confirm('¿Confirmas la eliminación de este profesional?')) return;
    try {
      await api(`/api/veterinarios/${id}/`, { method: 'DELETE' });
      mostrarAlerta('Profesional eliminado.', 'warning');
      cargarVeterinarios();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Tarjeta className="self-start">
        <h6 className="mb-4 flex items-center font-bold"><BsPersonBadgeFill className="mr-2 text-[#0d6efd]" />{editandoId ? 'Editar Profesional' : 'Incorporar Profesional'}</h6>
        <form onSubmit={guardar}>
          <Campo etiqueta="RUT Profesional"><input className={INPUT} required {...campo('rut')} /></Campo>
          <Campo etiqueta="Nombre Completo"><input className={INPUT} required {...campo('nombre_completo')} /></Campo>
          <Campo etiqueta="Especialidad Médica"><input className={INPUT} required {...campo('especialidad')} /></Campo>
          <Campo etiqueta="Correo Electrónico"><input type="email" className={INPUT} required {...campo('email')} /></Campo>
          <Campo etiqueta="Teléfono" className="mb-4"><input className={INPUT} required {...campo('telefono')} /></Campo>
          <Boton variante="dark" type="submit" className="w-full">Guardar Profesional</Boton>
          {editandoId && <Boton variante="outline-secondary" className="mt-2 w-full" onClick={cancelarEdicionVet}>Cancelar edición</Boton>}
        </form>
      </Tarjeta>

      <Tarjeta className="lg:col-span-2">
        <h6 className="mb-4 font-bold">Nómina de Médicos Veterinarios y Disponibilidad</h6>
        <div className="overflow-x-auto">
          <table className={TABLA}>
            <thead className={THEAD}>
              <tr>{['RUT', 'Profesional', 'Especialidad', 'Contacto', 'Estado en Agenda'].map((h) => <th key={h} className="p-2">{h}</th>)}<th className="p-2 text-right">Acciones</th></tr>
            </thead>
            <tbody>
              {veterinarios.map((v) => (
                <tr key={v.id} className="border-t border-[#dee2e6] hover:bg-black/[0.03]">
                  <td className="p-2">{formatearRut(v.rut)}</td>
                  <td className="p-2 font-bold">Dr(a). {v.nombre_completo}</td>
                  <td className="p-2"><Badge variante="info">{v.especialidad}</Badge></td>
                  <td className="p-2 text-sm">{v.email}<br />{v.telefono}</td>
                  <td className="p-2"><Badge variante={v.activo ? 'success' : 'danger'}>{v.activo ? 'Disponible' : 'Inactivo'}</Badge></td>
                  <td className="whitespace-nowrap p-2 text-right">
                    <Boton chico variante="outline-primary" className="mr-1" onClick={() => editarVet(v)} title="Editar"><BsPencilSquare /></Boton>
                    <Boton chico variante="outline-secondary" className="mr-1" onClick={() => toggleVet(v)} title="Cambiar Disponibilidad"><BsArrowRepeat /></Boton>
                    <Boton chico variante="outline-danger" onClick={() => eliminarVet(v.id)} title="Eliminar"><BsTrash /></Boton>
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
