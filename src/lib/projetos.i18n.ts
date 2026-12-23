import type { Idioma } from "./idioma";
import { PROJETOS, type Projeto } from "./projetos";

type Traducao = { tipo: string; descricao: string; chips: string[]; extra?: string };

const EN: Record<string, Traducao> = {
  ferrus: { tipo: "System · Industry", descricao: "Complete industrial management in 13 modules: production and OEE, quality with SPC and 8D, engineering, maintenance, purchasing, logistics, lab, environment, safety and IT, across multiple plants.", chips: ["13 modules", "Dashboards", "Real time", "Multi-site"] },
  "support-cell-lab": { tipo: "Website · Phone repair", descricao: "Premium repair service for iPhone and Galaxy with a 360° showroom, a 3D lab where the customer clicks each part to see the repair, time and price, and a 3-step quote on WhatsApp.", chips: ["3D models", "Exploded view", "Quotes", "Store panel"], extra: "View panel" },
  lume: { tipo: "Website · Real estate", descricao: "A property page with a video tour that follows your scroll: the camera walks into each room and every item in the house is detailed with numbered points and close-up shots.", chips: ["Video tour", "Room-by-room details", "Scrolling", "Mobile"] },
  atendente: { tipo: "Automation · Customer service", descricao: "A simulated assistant that replies instantly, shows only the open times and puts the customer on the calendar. It also reschedules and cancels in the chat. Try it as a customer of a barbershop, clinic or beauty studio (conversation in Portuguese).", chips: ["Instant replies", "Calendar", "Reschedule and cancel", "Simulation"] },
  brisa: { tipo: "Website · Real estate", descricao: "A showcase of vacation rentals with search, filters and gallery. Booking happens on Airbnb, with the platform's security and payment.", chips: ["Showcase", "Filters", "Airbnb", "Mobile"] },
  caete: { tipo: "Website · Environmental consulting", descricao: "Portfolio for an environmental licensing consultancy with background video, a licence timeline, case studies in stacked cards and a deadline simulator.", chips: ["Background video", "Immersive scrolling", "Simulator"] },
  mensura: { tipo: "Course platform · Metrology", descricao: "Online metrology school with video lessons on the site, a student area with saved progress, purchase via WhatsApp and an interactive caliper to practise readings.", chips: ["Video lessons", "Student area", "Interactive caliper"] },
  vetta: { tipo: "System · Retail", descricao: "Management for shoe and fashion stores: checkout with color and size grid, in-house credit, multi-store inventory, ABC-curve purchasing, finance, Brazilian e-invoices, online sales and an assistant that answers questions in Portuguese.", chips: ["POS", "Store credit", "Multi-store", "AI assistant"] },
  doceira: { tipo: "Store · Bakery", descricao: "A shop for cakes, party kits, sweets and savory snacks with an editorial bakery look and GSAP animations: titles that enter line by line, a menu that rearranges as you filter and a filling list. Priced cart, with the order sent already written to WhatsApp.", chips: ["GSAP", "Cart", "WhatsApp orders", "Party calculator"] },
};

const ES: Record<string, Traducao> = {
  ferrus: { tipo: "Sistema · Industria", descricao: "Gestión industrial completa en 13 módulos: producción y OEE, calidad con CEP y 8D, ingeniería, mantenimiento, compras, logística, laboratorio, medio ambiente, seguridad y TI, en varias plantas.", chips: ["13 módulos", "Dashboards", "Tiempo real", "Multiplanta"] },
  "support-cell-lab": { tipo: "Sitio · Servicio técnico", descricao: "Servicio técnico premium para iPhone y Galaxy con showroom 360°, laboratorio 3D donde el cliente hace clic en cada pieza para ver reparación, tiempo y precio, y presupuesto en 3 pasos por WhatsApp.", chips: ["Modelos 3D", "Vista explosionada", "Presupuesto", "Panel de la tienda"], extra: "Ver panel" },
  lume: { tipo: "Sitio · Inmobiliario", descricao: "Página de un inmueble con recorrido en video que acompaña el desplazamiento: la cámara entra en cada ambiente y cada elemento de la casa se detalla con puntos numerados y planos cercanos.", chips: ["Recorrido en video", "Detalles por ambiente", "Desplazamiento", "Móvil"] },
  atendente: { tipo: "Automatización · Atención", descricao: "Simulación de un asistente que responde al instante, muestra solo los horarios libres y deja al cliente agendado. También reprograma y cancela en la conversación. Pruébalo como cliente de una barbería, clínica o centro de estética (conversación en portugués).", chips: ["Respuesta al instante", "Agenda", "Reprogramar y cancelar", "Simulación"] },
  brisa: { tipo: "Sitio · Inmobiliario", descricao: "Vitrina de inmuebles de temporada con búsqueda, filtros y galería. La reserva se hace en Airbnb, con la seguridad y el pago de la plataforma.", chips: ["Vitrina", "Filtros", "Airbnb", "Móvil"] },
  caete: { tipo: "Sitio · Consultoría ambiental", descricao: "Portafolio de una consultora de licencias ambientales con video de fondo, línea de tiempo de la licencia, casos en tarjetas apiladas y un simulador de plazos.", chips: ["Video de fondo", "Desplazamiento inmersivo", "Simulador"] },
  mensura: { tipo: "Plataforma de cursos · Metrología", descricao: "Escuela online de metrología con clases en video dentro del sitio, área del alumno con progreso guardado, compra por WhatsApp y un calibrador interactivo para practicar la lectura.", chips: ["Clases en video", "Área del alumno", "Calibrador interactivo"] },
  vetta: { tipo: "Sistema · Comercio minorista", descricao: "Gestión para tiendas de calzado y moda: caja con variantes de color y talla, crédito propio, inventario multitienda, compras por curva ABC, finanzas, facturación electrónica de Brasil, ventas online y un asistente que responde preguntas en portugués.", chips: ["TPV", "Crédito propio", "Multitienda", "Asistente IA"] },
  doceira: { tipo: "Tienda · Pastelería", descricao: "Tienda de tortas, kits de fiesta, dulces y bocadillos con estética de pastelería editorial y animaciones en GSAP: títulos que entran línea por línea, menú que se reorganiza al filtrar y una carta de rellenos. Carrito con precios y pedido enviado ya redactado a WhatsApp.", chips: ["GSAP", "Carrito", "Pedido por WhatsApp", "Calculadora de fiesta"] },
};

export function projetosEm(idioma: Idioma): Projeto[] {
  if (idioma === "pt") return PROJETOS;
  const textos = idioma === "en" ? EN : ES;
  return PROJETOS.map((p) => {
    const t = textos[p.id];
    if (!t) return p;
    return { ...p, tipo: t.tipo, descricao: t.descricao, chips: t.chips, extra: p.extra && { ...p.extra, rotulo: t.extra ?? p.extra.rotulo } };
  });
}
