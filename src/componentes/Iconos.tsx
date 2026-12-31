import type { ReactNode } from 'react'

const svg = (hijos: ReactNode) => () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {hijos}
  </svg>
)
export const Volver = svg(<path d="M15 5l-7 7 7 7" />)
export const Atras = Volver
export const Adelante = svg(<path d="M9 5l7 7-7 7" />)
export const Lista = svg(<path d="M5 6h14M5 12h14M5 18h9" />)
export const Girar = svg(<><path d="M7 4v14M7 4L3.5 7.5M7 4l3.5 3.5" /><path d="M17 20V6M17 20l-3.5-3.5M17 20l3.5-3.5" /></>)
export const Bandera = svg(<path d="M6 21V4h12l-3 4.5 3 4.5H6" />)
export const Ajuste = svg(<><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.5" /><circle cx="8" cy="17" r="2.5" /></>)
export const Cerrar = svg(<path d="M6 6l12 12M18 6L6 18" />)
export const Bajar = svg(<path d="M12 4v11M12 15l-4.5-4.5M12 15l4.5-4.5M5 20h14" />)
export const Tilde = svg(<path d="M5 12.5l4.5 4.5L19 7.5" />)

/** La marca: un peón que piensa en ajedrez. Es el mismo dibujo del ícono de la app. */
export const Marca = () => (
  <svg viewBox="0 0 100 100" width="100" height="100" aria-hidden="true" className="marca">
    <path className="cuerpo" d="M50 8a24 24 0 0 0-14.2 43.4C35 62 30 70 24 77h52c-6-7-11-15-11.8-25.6A24 24 0 0 0 50 8zM20 82h60v10H20z" />
    <path className="tablerito" d="M50 18h13v14H50zM37 32h13v14H37z" />
  </svg>
)
