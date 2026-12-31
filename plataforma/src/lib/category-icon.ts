/* ============================================================
   ÍCONO SUGERIDO PARA UNA CATEGORÍA O UN PLATILLO
   ------------------------------------------------------------
   Sin ícono elegido, todo salía con los mismos cubiertos: repetido en
   todas no dice nada. Este es el que sugiere su nombre («Pastas» → pasta).
   Lo usan el panel y la carta del comensal, para que digan lo mismo
   (auditoría 2026-10-02, MEN-08 y CAT-06; familia propia, 2026-12-30).
   ============================================================ */

import { ICONOS_CARTA } from '@/lib/iconos/carta';

export function fold(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Lo que se pinta cuando el nombre no dice nada: los cubiertos. */
export const ICONO_GENERAL = 'general';

/** Palabras que reconoce cada ícono (sin acentos; el plural va solo). */
export const PALABRAS_ICONO: Record<string, string> = {
  entradas: 'entrada,botana,aperitivo,boquita,boquitas,antojito,snack,picar,picadera,brocheta,pincho',
  compartir: 'compartir,bandeja,tabla,familiar,surtido',
  nachos: 'nacho,totopo',
  papas: 'papas,papitas,papas fritas,fries,yuca',
  alitas: 'alita,alitas,wing,wings',
  hamburguesa: 'hamburguesa,burger,cheeseburger',
  pizza: 'pizza,calzone,stromboli',
  pasta: 'pasta,espagueti,spaghetti,lasagna,lasana,fettuccine,ravioli,canelones,macarrones,italiana,italiano',
  tacos: 'taco,gringa,mexicana,mexicano,al pastor,birria,quesabirria',
  burritos: 'burrito,wrap,fajita,enrollado,shawarma,gyro,kebab',
  quesadillas: 'quesadilla,crepa,crepe',
  sandwiches: 'sandwich,sanwich,sanduche,emparedado,panini,baguette,club,sub,torta,tostada',
  shucos: 'shuco,chuco,hot dog,hotdog,perro caliente,salchicha,mixta',
  carnes: 'carne,res,churrasco,lomito,puyazo,steak,filete,bistec,corte,cortes,fuerte',
  parrilla: 'parrilla,parrillada,grill,brasa,bbq,barbacoa,asado,asados',
  costillas: 'costilla,ribs,cerdo,chuleta,adobado',
  pollo: 'pollo,chicken,pechuga,nugget,tender,pavo,gallina',
  embutidos: 'chorizo,longaniza,embutido,salami,jamon',
  pescados: 'pescado,filete de pescado,tilapia,mojarra,salmon,atun,robalo',
  mariscos: 'marisco,langosta,cangrejo,pulpo,calamar,del mar',
  camarones: 'camaron,shrimp,langostino',
  ceviches: 'ceviche,coctel de camaron,aguachile,tiradito',
  sushi: 'sushi,maki,roll,rollo,nigiri,sashimi,japonesa,temaki',
  arroces: 'arroz,rice,paella,risotto',
  bowls: 'bowl,poke,tazon',
  fideos: 'ramen,fideo,noodle,noodles,udon,pho,tallarin,tallarines',
  china: 'china,chino,chow mein,chaomin,wok,asiatica,oriental,chop suey',
  sopas: 'sopa,soup,crema,consome',
  caldos: 'caldo,guiso,guisado,pepian,jocon,kakik,estofado,cocido,recado,casera,tipica,tipico,tipicos,chapin',
  ensaladas: 'ensalada,salad',
  desayunos: 'desayuno,breakfast,brunch,omelette,omelet',
  huevos: 'huevo',
  tamales: 'tamal,tamalito,chuchito,paches,pache,rellenito',
  tortillas: 'tortilla,pupusa,gordita,arepa,sope,baleada',
  empanadas: 'empanada,pastelito,dobladas,doblada',
  elotes: 'elote,maiz,elotitos,elote loco',
  frijoles: 'frijol,frijoles,soya,volteados',
  infantil: 'infantil,nino,ninos,kids,peques,chiquitos',
  combos: 'combo,paquete,promocion,oferta,2x1',
  especialidades: 'especialidad,especialidades,de la casa,especial,chef,signature,gourmet,del dia,almuerzo,cena',
  favoritos: 'favorito,popular,mas vendido,mas pedido,destacado,recomendado,premium',
  novedades: 'nuevo,novedad,novedades,temporada,edicion',
  general: 'general,comida,platillo',
  vegano: 'vegano,vegana,vegan,saludable,organico,natural,light,fit',
  vegetales: 'vegetariano,vegetariana,verdura,vegetal,vegetales,zanahoria,guarnicion,acompanamiento,extra,extras,adicional,adicionales',
  frutas: 'fruta,fruit,manzana',
  aguacate: 'aguacate,guacamole,guacamol',
  quesos: 'queso,cheese',
  salsas: 'salsa,aderezo,dip,chirmol',
  picante: 'picante,chile,spicy,jalapeno,habanero,enchilado',
  panes: 'pan,panes,panaderia,bread,bagel',
  pandulce: 'pan dulce,concha,champurrada,reposteria,bolleria',
  croissants: 'croissant,medialuna,cuernito,hojaldre',
  pasteles: 'pastel,cake,torta dulce,queque',
  postres: 'postre,dessert,dulce,sweet,cheesecake,pay,pie,tarta',
  cupcakes: 'cupcake,muffin,magdalena,quequito',
  helados: 'helado,gelato,ice cream,sundae,nieve,cono',
  paletas: 'paleta,choco banano,chocobanano,granizada,granizado,topogigio',
  galletas: 'galleta,cookie,brownie',
  donas: 'dona,donut,rosquilla,churro,bunuelo',
  flanes: 'flan,gelatina,pudin,pudding,tres leches,mousse',
  chocolates: 'chocolate,cacao,cocoa,bombon,trufa,confiteria',
  panqueques: 'panqueque,pancake,hotcake,hot cake',
  waffles: 'waffle,wafle,gofre',
  bebidas: 'bebida,gaseosa,refresco,soda,coca,pepsi,drink,drinks,agua fresca,aguas frescas',
  cafe: 'cafe,coffee,latte,capuchino,espreso,expreso,americano,moka,mocha,bebida caliente,bebidas calientes',
  cafefrio: 'frappe,frape,cold brew,cafe frio,cafe helado,te frio,iced,frio,fria,bebida fria,bebidas frias',
  te: 'te,tea,infusion,tisana,matcha,chai',
  atoles: 'atol,atole,ponche,arroz con leche,horchata',
  jugos: 'jugo,juice,naranjada,fresco,frescos',
  limonadas: 'limonada,limon,rosa de jamaica,jamaica,tamarindo',
  licuados: 'licuado,smoothie,batido,malteada,shake,milkshake',
  boba: 'boba,bubble,burbuja,tapioca',
  agua: 'agua,agua pura,agua mineral,embotellada',
  leche: 'leche,lacteo,dairy,yogurt,yogur',
  cervezas: 'cerveza,beer,michelada,chela,artesanal',
  vinos: 'vino,wine,sangria,champan,espumante',
  cocteles: 'coctel,cocktail,trago,margarita,mojito,bar,alcohol,cantina,bebida alcoholica,bebidas alcoholicas',
  licores: 'licor,ron,whisky,tequila,vodka,shot,botella',
};

const escapar = (kw: string) => fold(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* Palabra completa (con su plural), no un trozo: con `includes`, el «te»
   de té casaba con «Platos fuerTEs» y la categoría salía con una taza. */
export function hasWord(text: string, kw: string): boolean {
  return new RegExp(`(^|[^a-z0-9])${escapar(kw)}(s|es)?($|[^a-z0-9])`).test(text);
}

/* Una sola pasada por nombre: las más largas primero, así «café helado»
   gana a «café» cuando empiezan en el mismo sitio. */
const ICONO_DE_PALABRA = new Map(
  Object.entries(PALABRAS_ICONO).flatMap(([icono, ps]) => ps.split(',').map((p) => [p, icono] as [string, string])),
);
const CUALQUIERA = new RegExp(
  `(?:^|[^a-z0-9])(${[...ICONO_DE_PALABRA.keys()].sort((a, b) => b.length - a.length).map(escapar).join('|')})(?:s|es)?(?![a-z0-9])`,
);

/** Manda la primera palabra reconocida: «Pastel de zanahoria» es un pastel. */
export function suggestIcon(name: string): string {
  const palabra = CUALQUIERA.exec(fold(name))?.[1];
  return (palabra && ICONO_DE_PALABRA.get(palabra)) || ICONO_GENERAL;
}

/** Para un platillo, null si su nombre no dice qué es: entonces manda su
    categoría. Lo que va después de «con» acompaña: «Doble con queso», en
    Hamburguesas, es una hamburguesa. */
export function suggestPlatoIcon(name: string): string | null {
  const icono = suggestIcon(fold(name).split(/\scon\s/)[0]);
  return icono === ICONO_GENERAL ? null : icono;
}

/* ── Íconos guardados antes de la familia propia ──────────────
   El formulario guardaba siempre un ícono, también el que solo había
   sugerido. Si el guardado es justo el que se sugería entonces, nadie lo
   eligió: se vuelve a sugerir con los dibujos nuevos. Si es otro, lo
   escogió el dueño y se respeta. Nada de esto toca la base. */
const SUGERENCIA_ANTERIOR: [string, string[]][] = [
  ['coffee',    ['cafe', 'coffee', 'te', 'latte', 'capuchino', 'espreso', 'expreso', 'boba', 'jugo', 'refresco', 'cocoa', 'matcha', 'bebida', 'agua', 'soda', 'limonada', 'horchata']],
  ['sparkle',   ['cocktail', 'coctel', 'bar', 'alcohol', 'cerveza', 'beer', 'vino', 'wine', 'copa', 'bebida alcoholica', 'cantina']],
  ['ice',       ['frappe', 'smoothie', 'batido', 'licuado', 'malteada', 'shake', 'frio', 'agua fresca']],
  ['flame',     ['parrilla', 'grill', 'brasa', 'bbq', 'barbecue', 'carne', 'asado', 'parrillada', 'alitas', 'wings', 'taco', 'plato fuerte', 'fuerte']],
  ['leaf',      ['vegano', 'vegetal', 'ensalada', 'salad', 'saludable', 'verde', 'organico', 'natural', 'verduras', 'fruta', 'fruit', 'vegetariano', 'entrada', 'botana', 'aperitivo']],
  ['cookie',    ['postre', 'dessert', 'pastel', 'torta', 'dulce', 'sweet', 'galleta', 'helado', 'gelatina', 'flan', 'brownie', 'crepa', 'waffle', 'pan dulce']],
  ['croissant', ['sandwich', 'sanwich', 'hamburguesa', 'burger', 'torta', 'wrap', 'hot dog', 'hotdog', 'baguette', 'pan', 'bread', 'tostada', 'quesadilla', 'burritos']],
  ['milk',      ['lacteo', 'queso', 'leche', 'dairy', 'yogurt', 'yogur', 'cremoso']],
  ['wheat',     ['pasta', 'arroz', 'rice', 'cereal', 'harina', 'espagueti', 'fideos', 'noodles']],
  ['star',      ['especial', 'special', 'premium', 'signature', 'chef', 'popular', 'favorito', 'destacado', 'promocion', 'oferta', 'combo']],
  ['bagel',     ['pizza', 'donut', 'dona', 'bagel', 'empanada', 'gordita', 'arepa']],
];

function sugeridoAntes(name: string): string {
  const n = fold(name);
  return SUGERENCIA_ANTERIOR.find(([, kws]) => kws.some((kw) => hasWord(n, kw)))?.[0] ?? 'utensils';
}

const pintable = (icon: string | null | undefined): string | null => {
  const limpio = icon?.trim();
  return limpio && Object.hasOwn(ICONOS_CARTA, limpio) ? limpio : null;
};

/** El ícono que el dueño eligió para la categoría, o null si es automático. */
export function iconoElegido(icon: string | null | undefined, name: string): string | null {
  const guardado = pintable(icon);
  return guardado && guardado !== 'utensils' && guardado !== sugeridoAntes(name) ? guardado : null;
}

/** El ícono con el que se ve una categoría en todas partes. */
export function iconoDeCategoria(c: { icon?: string | null; name: string }): string {
  return iconoElegido(c.icon, c.name) ?? suggestIcon(c.name);
}

/** El de un platillo sin foto: el suyo, el que dice su nombre o el de su
    categoría (auditoría 28-nov, UI-09). */
export function iconoDePlatillo(p: { icon?: string | null; name: string }, deCategoria?: string | null): string {
  return pintable(p.icon) ?? suggestPlatoIcon(p.name) ?? deCategoria ?? ICONO_GENERAL;
}
