// Componentes visuales reutilizables. Replican el estilo de la Evaluación 3
// (Bootstrap) usando Tailwind: tarjetas blancas redondeadas, botones y badges con los mismos colores.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BsInfoCircleFill, BsXLg } from 'react-icons/bs';

// ---------- Utilidades (mismas funciones que base.html de la Eva 3) ----------
export function formatearRut(rut) {
  const limpio = String(rut).replace(/[^0-9kK]/g, '').toUpperCase();
  if (limpio.length < 2) return rut;
  const cuerpo = limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${cuerpo}-${limpio.slice(-1)}`;
}

export function formatearFecha(iso) {
  if (!iso) return '';
  const [anio, mes, dia] = String(iso).slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

export function hoyISO() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
}

// ---------- Colores Bootstrap ----------
const BOTONES = {
  success: 'bg-[#198754] text-white hover:bg-[#157347]',
  primary: 'bg-[#0d6efd] text-white hover:bg-[#0b5ed7]',
  dark: 'bg-[#212529] text-white hover:bg-[#1c1f23]',
  warning: 'bg-[#ffc107] text-black hover:bg-[#ffca2c]',
  info: 'bg-[#0dcaf0] text-white hover:bg-[#31d2f2]',
  secondary: 'bg-[#6c757d] text-white hover:bg-[#5c636a]',
  danger: 'bg-[#dc3545] text-white hover:bg-[#bb2d3b]',
  'outline-primary': 'border border-[#0d6efd] text-[#0d6efd] hover:bg-[#0d6efd] hover:text-white',
  'outline-danger': 'border border-[#dc3545] text-[#dc3545] hover:bg-[#dc3545] hover:text-white',
  'outline-secondary': 'border border-[#6c757d] text-[#6c757d] hover:bg-[#6c757d] hover:text-white',
  'outline-success': 'border border-[#198754] text-[#198754] hover:bg-[#198754] hover:text-white',
};

export function Boton({ variante = 'primary', chico, className = '', children, ...props }) {
  const tam = chico ? 'px-2 py-1 text-sm' : 'px-3 py-1.5';
  return (
    <button type="button" {...props}
      className={`inline-flex items-center justify-center gap-1 rounded-md font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${tam} ${BOTONES[variante]} ${className}`}>
      {children}
    </button>
  );
}

const BADGES = {
  primary: 'bg-[#0d6efd] text-white', success: 'bg-[#198754] text-white', danger: 'bg-[#dc3545] text-white',
  warning: 'bg-[#ffc107] text-black', info: 'bg-[#0dcaf0] text-black', secondary: 'bg-[#6c757d] text-white',
  dark: 'bg-[#212529] text-white', 'info-subtle': 'bg-[#cff4fc] text-black', 'success-subtle': 'bg-[#d1e7dd] text-[#0f5132]',
};

export function Badge({ variante = 'secondary', className = '', children }) {
  return <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${BADGES[variante]} ${className}`}>{children}</span>;
}

export function Tarjeta({ className = '', children }) {
  return <div className={`rounded-[14px] bg-white p-6 shadow-[0_4px_16px_rgba(0,0,0,0.05)] ${className}`}>{children}</div>;
}

export const INPUT_BASE = 'rounded-md border border-[#dee2e6] bg-white px-3 py-1.5 text-[15px] focus:border-[#86b7fe] focus:outline-none focus:ring-4 focus:ring-[#0d6efd]/25 disabled:bg-[#e9ecef]';
export const INPUT = `w-full ${INPUT_BASE}`;
export const ETIQUETA = 'mb-1 block text-sm font-semibold';
export const TABLA = 'w-full text-left text-[15px]';
export const THEAD = 'bg-[#f8f9fa] text-sm';

export function Campo({ etiqueta, children, className = '' }) {
  return (
    <label className={`mb-2 block ${className}`}>
      <span className={ETIQUETA}>{etiqueta}</span>
      {children}
    </label>
  );
}

// ---------- Ventana modal (reemplaza bootstrap.Modal) ----------
export function Modal({ abierto, titulo, color = 'bg-[#212529]', alCerrar, children, pie, onSubmit }) {
  useEffect(() => {
    if (!abierto) return undefined;
    const esc = (e) => e.key === 'Escape' && alCerrar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [abierto, alCerrar]);
  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-[1060] flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-12" onMouseDown={(e) => e.target === e.currentTarget && alCerrar()}>
      <form onSubmit={onSubmit} className="w-full max-w-lg overflow-hidden rounded-lg bg-white shadow-xl">
        <div className={`flex items-center justify-between px-4 py-3 text-white ${color}`}>
          <h6 className="font-bold">{titulo}</h6>
          <button type="button" onClick={alCerrar} aria-label="Cerrar" className="opacity-80 hover:opacity-100"><BsXLg /></button>
        </div>
        <div className="p-4">{children}</div>
        <div className="flex justify-end gap-2 border-t border-[#dee2e6] px-4 py-3">{pie}</div>
      </form>
    </div>
  );
}

// ---------- Alerta global (reemplaza mostrarAlerta de base.html) ----------
const ContextoAlerta = createContext(() => {});

const ALERTAS = {
  success: 'border-[#a3cfbb] bg-[#d1e7dd] text-[#0a3622]',
  danger: 'border-[#f1aeb5] bg-[#f8d7da] text-[#58151c]',
  warning: 'border-[#ffe69c] bg-[#fff3cd] text-[#664d03]',
  info: 'border-[#9eeaf9] bg-[#cff4fc] text-[#055160]',
};

export function ProveedorAlerta({ children }) {
  const [alerta, setAlerta] = useState(null);
  const mostrarAlerta = useCallback((mensaje, tipo = 'success') => {
    setAlerta({ mensaje, tipo, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!alerta) return undefined;
    const t = setTimeout(() => setAlerta(null), 5500);
    return () => clearTimeout(t);
  }, [alerta]);
  return (
    <ContextoAlerta.Provider value={mostrarAlerta}>
      {alerta && (
        <div role="alert" className={`mb-3 flex items-center gap-2 rounded-md border px-4 py-3 shadow-sm ${ALERTAS[alerta.tipo]}`}>
          <BsInfoCircleFill className="shrink-0" />
          <span className="flex-1">{alerta.mensaje}</span>
          <button type="button" onClick={() => setAlerta(null)} aria-label="Cerrar"><BsXLg /></button>
        </div>
      )}
      {children}
    </ContextoAlerta.Provider>
  );
}

export function useAlerta() {
  return useContext(ContextoAlerta);
}
