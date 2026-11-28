import { useCallback, useEffect, useState } from 'react';
import { BsPencilSquare, BsPersonPlusFill, BsSearch, BsTrash } from 'react-icons/bs';
import { api } from '../api.js';
import { Badge, Boton, Campo, INPUT, Modal, TABLA, THEAD, Tarjeta, formatearRut, useAlerta } from '../ui.jsx';

const VACIO = { rut: '', nombre_completo: '', telefono: '', email: '', direccion: '' };

export default function Tutores() {
  const mostrarAlerta = useAlerta();
  const [tutores, setTutores] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [form, setForm] = useState(VACIO);
  const [editandoId, setEditandoId] = useState(null);
  const [abierto, setAbierto] = useState(false);

  const cargarTutores = useCallback(async () => {
    try {
      setTutores(await api('/api/tutores/'));
    } catch (e) {
      mostrarAlerta(e.message, 'danger');
    }
  }, [mostrarAlerta]);

  useEffect(() => {
    cargarTutores();
  }, [cargarTutores]);

  const q = busqueda.toLowerCase();
  const filtrados = tutores.filter((t) => t.nombre_completo.toLowerCase().includes(q) || t.rut.toLowerCase().includes(q) || t.email.toLowerCase().includes(q));
  const campo = (n) => ({ value: form[n], onChange: (e) => setForm({ ...form, [n]: e.target.value }) });

  function abrirModalTutor() {
    setForm(VACIO);
    setEditandoId(null);
    setAbierto(true);
  }

  function editarTutor(t) {
    setForm({ rut: t.rut, nombre_completo: t.nombre_completo, telefono: t.telefono, email: t.email, direccion: t.direccion });
    setEditandoId(t.id);
    setAbierto(true);
  }

  async function guardar(e) {
    e.preventDefault();
    try {
      if (editandoId) {
        await api(`/api/tutores/${editandoId}/`, { method: 'PUT', body: form });
        mostrarAlerta('Tutor actualizado correctamente.');
      } else {
        await api('/api/tutores/', { method: 'POST', body: form });
        mostrarAlerta('Tutor registrado exitosamente.');
      }
      setAbierto(false);
      cargarTutores();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  async function eliminarTutor(id) {
    if (!window.confirm('¿Confirmas la eliminación de este tutor?')) return;
    try {
      await api(`/api/tutores/${id}/`, { method: 'DELETE' });
      mostrarAlerta('Tutor eliminado.', 'warning');
      cargarTutores();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  return (
    <Tarjeta>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full md:w-5/12">
          <span className="flex items-center rounded-l-md border border-r-0 border-[#dee2e6] bg-white px-3"><BsSearch /></span>
          <input className={`${INPUT} rounded-l-none`} placeholder="Buscar tutor por RUT, nombre o correo..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <Boton variante="success" onClick={abrirModalTutor}><BsPersonPlusFill /> Nuevo Tutor</Boton>
      </div>

      <div className="overflow-x-auto">
        <table className={TABLA}>
          <thead className={THEAD}>
            <tr>{['RUT', 'Nombre Completo', 'Teléfono', 'Correo Electrónico', 'Dirección', 'Mascotas'].map((h) => <th key={h} className="p-2">{h}</th>)}<th className="p-2 text-right">Acciones</th></tr>
          </thead>
          <tbody>
            {filtrados.map((t) => (
              <tr key={t.id} className="border-t border-[#dee2e6] hover:bg-black/[0.03]">
                <td className="p-2 font-semibold">{formatearRut(t.rut)}</td>
                <td className="p-2 font-bold">{t.nombre_completo}</td>
                <td className="p-2">{t.telefono}</td>
                <td className="p-2">{t.email}</td>
                <td className="p-2">{t.direccion}</td>
                <td className="p-2"><Badge variante="info-subtle">{t.total_mascotas} paciente(s)</Badge></td>
                <td className="whitespace-nowrap p-2 text-right">
                  <Boton chico variante="outline-primary" className="mr-1" onClick={() => editarTutor(t)} title="Editar"><BsPencilSquare /></Boton>
                  <Boton chico variante="outline-danger" onClick={() => eliminarTutor(t.id)} title="Eliminar"><BsTrash /></Boton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal abierto={abierto} titulo={editandoId ? `Editar Tutor: ${form.nombre_completo}` : 'Registrar Nuevo Tutor'} alCerrar={() => setAbierto(false)} onSubmit={guardar}
        pie={<><Boton chico variante="secondary" onClick={() => setAbierto(false)}>Cancelar</Boton><Boton chico variante="success" type="submit">Guardar Tutor</Boton></>}>
        <Campo etiqueta="RUT Chileno"><input className={INPUT} required {...campo('rut')} /></Campo>
        <Campo etiqueta="Nombre Completo"><input className={INPUT} required {...campo('nombre_completo')} /></Campo>
        <Campo etiqueta="Teléfono"><input className={INPUT} required {...campo('telefono')} /></Campo>
        <Campo etiqueta="Correo Electrónico"><input type="email" className={INPUT} required {...campo('email')} /></Campo>
        <Campo etiqueta="Dirección"><input className={INPUT} required {...campo('direccion')} /></Campo>
      </Modal>
    </Tarjeta>
  );
}
