import { useCallback, useEffect, useState } from 'react';
import { BsPencilSquare, BsPlusCircleFill, BsSearch, BsTrash } from 'react-icons/bs';
import { api } from '../api.js';
import { Badge, Boton, Campo, INPUT, Modal, TABLA, THEAD, Tarjeta, formatearFecha, formatearRut, useAlerta } from '../ui.jsx';

const VACIO = { tutor: '', nombre: '', especie: 'CANINO', sexo: 'M', raza: '', fecha_nacimiento: '', peso_kg: '' };

export default function Mascotas() {
  const mostrarAlerta = useAlerta();
  const [mascotas, setMascotas] = useState([]);
  const [tutores, setTutores] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [especie, setEspecie] = useState('');
  const [form, setForm] = useState(VACIO);
  const [editandoId, setEditandoId] = useState(null);
  const [abierto, setAbierto] = useState(false);

  const cargarMascotas = useCallback(async () => {
    try {
      const [listaMascotas, listaTutores] = await Promise.all([api('/api/mascotas/'), api('/api/tutores/')]);
      setMascotas(listaMascotas);
      setTutores(listaTutores);
    } catch (e) {
      mostrarAlerta(e.message, 'danger');
    }
  }, [mostrarAlerta]);

  useEffect(() => {
    cargarMascotas();
  }, [cargarMascotas]);

  const q = busqueda.toLowerCase();
  const filtradas = mascotas.filter((m) => (!especie || m.especie === especie)
    && (m.nombre.toLowerCase().includes(q) || m.raza.toLowerCase().includes(q) || m.tutor_nombre.toLowerCase().includes(q)));
  const campo = (n) => ({ value: form[n], onChange: (e) => setForm({ ...form, [n]: e.target.value }) });

  function abrirModalMascota() {
    setForm({ ...VACIO, tutor: tutores[0] ? String(tutores[0].id) : '' });
    setEditandoId(null);
    setAbierto(true);
  }

  function editarMascota(m) {
    setForm({ tutor: String(m.tutor), nombre: m.nombre, especie: m.especie, sexo: m.sexo, raza: m.raza, fecha_nacimiento: m.fecha_nacimiento, peso_kg: m.peso_kg });
    setEditandoId(m.id);
    setAbierto(true);
  }

  async function guardar(e) {
    e.preventDefault();
    try {
      if (editandoId) {
        await api(`/api/mascotas/${editandoId}/`, { method: 'PUT', body: form });
        mostrarAlerta('Mascota actualizada.');
      } else {
        await api('/api/mascotas/', { method: 'POST', body: form });
        mostrarAlerta('Mascota registrada exitosamente.');
      }
      setAbierto(false);
      cargarMascotas();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  async function eliminarMascota(id) {
    if (!window.confirm('¿Confirmas la eliminación de esta mascota?')) return;
    try {
      await api(`/api/mascotas/${id}/`, { method: 'DELETE' });
      mostrarAlerta('Mascota eliminada.', 'warning');
      cargarMascotas();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  return (
    <Tarjeta>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full md:w-1/3">
          <span className="flex items-center rounded-l-md border border-r-0 border-[#dee2e6] bg-white px-3"><BsSearch /></span>
          <input className={`${INPUT} rounded-l-none`} placeholder="Buscar por mascota, raza o tutor..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <select className={`${INPUT} md:w-1/4`} value={especie} onChange={(e) => setEspecie(e.target.value)}>
          <option value="">Todas las Especies</option>
          <option value="CANINO">Caninos (Perros)</option>
          <option value="FELINO">Felinos (Gatos)</option>
          <option value="AVE">Aves</option>
          <option value="EXOTICO">Exóticos</option>
        </select>
        <Boton variante="primary" onClick={abrirModalMascota}><BsPlusCircleFill /> Registrar Mascota</Boton>
      </div>

      <div className="overflow-x-auto">
        <table className={TABLA}>
          <thead className={THEAD}>
            <tr>{['Nombre Paciente', 'Especie / Raza', 'Sexo', 'Fecha Nacimiento', 'Peso', 'Tutor Responsable'].map((h) => <th key={h} className="p-2">{h}</th>)}<th className="p-2 text-right">Acciones</th></tr>
          </thead>
          <tbody>
            {filtradas.map((m) => (
              <tr key={m.id} className="border-t border-[#dee2e6] hover:bg-black/[0.03]">
                <td className="p-2 font-bold">{m.nombre}</td>
                <td className="p-2"><Badge>{m.especie_display}</Badge> {m.raza}</td>
                <td className="p-2">{m.sexo === 'M' ? 'Macho' : 'Hembra'}</td>
                <td className="p-2">{formatearFecha(m.fecha_nacimiento)}</td>
                <td className="p-2">{m.peso_kg} Kg</td>
                <td className="p-2">{m.tutor_nombre} <small className="text-[#6c757d]">({formatearRut(m.tutor_rut)})</small></td>
                <td className="whitespace-nowrap p-2 text-right">
                  <Boton chico variante="outline-primary" className="mr-1" onClick={() => editarMascota(m)} title="Editar"><BsPencilSquare /></Boton>
                  <Boton chico variante="outline-danger" onClick={() => eliminarMascota(m.id)} title="Eliminar"><BsTrash /></Boton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal abierto={abierto} color="bg-[#0d6efd]" titulo={editandoId ? `Editar Paciente: ${form.nombre}` : 'Registrar Nueva Mascota'} alCerrar={() => setAbierto(false)} onSubmit={guardar}
        pie={<><Boton chico variante="secondary" onClick={() => setAbierto(false)}>Cancelar</Boton><Boton chico variante="primary" type="submit">Guardar Mascota</Boton></>}>
        <Campo etiqueta="Tutor Responsable">
          <select className={INPUT} required {...campo('tutor')}>
            {tutores.map((t) => <option key={t.id} value={t.id}>{t.nombre_completo} ({formatearRut(t.rut)})</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Nombre de la Mascota"><input className={INPUT} required {...campo('nombre')} /></Campo>
        <div className="grid grid-cols-2 gap-2">
          <Campo etiqueta="Especie">
            <select className={INPUT} {...campo('especie')}>
              <option value="CANINO">Canino (Perro)</option><option value="FELINO">Felino (Gato)</option>
              <option value="AVE">Ave</option><option value="EXOTICO">Exótico</option>
            </select>
          </Campo>
          <Campo etiqueta="Sexo">
            <select className={INPUT} {...campo('sexo')}><option value="M">Macho</option><option value="H">Hembra</option></select>
          </Campo>
        </div>
        <Campo etiqueta="Raza"><input className={INPUT} required {...campo('raza')} /></Campo>
        <div className="grid grid-cols-2 gap-2">
          <Campo etiqueta="Fecha Nacimiento"><input type="date" className={INPUT} required {...campo('fecha_nacimiento')} /></Campo>
          <Campo etiqueta="Peso (Kg)"><input type="number" step="0.1" className={INPUT} required {...campo('peso_kg')} /></Campo>
        </div>
      </Modal>
    </Tarjeta>
  );
}
