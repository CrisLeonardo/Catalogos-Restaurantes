/* Iconos — Hugeicons (familia "Stroke Rounded", @hugeicons/core-free-icons).
   Antes eran SVGs derivados de Lucide a mano; ahora se renderizan con
   HugeiconsIcon, pero la firma pública `<Icon name="x" size={} />` no
   cambió: ningún call-site (~230 en el panel admin) necesitó tocarse.
   Sirve en server y cliente.

   La parte que usa la carta del comensal vive en icons-carta.tsx (para que
   un teléfono no baje los íconos del panel); aquí se le suman los demás. */

import { ICONOS_CARTA, pintarIcono, type IconProps } from '@/components/icons-carta';
import type { IconSvgElement } from '@hugeicons/react';
import {
  ArrowUp01Icon,
  ArrowUpRight01Icon,
  BankIcon,
  Book02Icon,
  BookOpen01Icon,
  BoxIcon,
  Calendar01Icon,
  CenterFocusIcon,
  ChartIcon,
  ChartIncreaseIcon,
  ComputerIcon,
  Copy01Icon,
  DashboardSquare01Icon,
  FlaskConicalIcon,
  InboxIcon,
  Key01Icon,
  KeyboardIcon,
  LaptopPhoneSyncIcon,
  Layout01Icon,
  LayoutLeftIcon,
  Login01Icon,
  Mail01Icon,
  Mic01Icon,
  Moon02Icon,
  Note01Icon,
  Notification03Icon,
  PauseIcon,
  PencilEdit01Icon,
  PercentIcon,
  PlayIcon,
  Plug01Icon,
  PrinterIcon,
  Restaurant01Icon,
  Settings01Icon,
  Shield01Icon,
  SidebarLeftIcon,
  SmartPhone01Icon,
  SmileIcon,
  SplitIcon,
  SquareLock01Icon,
  Store02Icon,
  Sun01Icon,
  Sun03Icon,
  Undo02Icon,
  UserAdd01Icon,
  ViewIcon,
  ViewOffIcon,
  VolumeHighIcon,
} from '@hugeicons/core-free-icons';

export const ICON_PATHS: Record<string, IconSvgElement> = {
  ...ICONOS_CARTA,
  // nav / ui
  mic: Mic01Icon,
  keyboard: KeyboardIcon,
  layout: Layout01Icon,
  sidebar: SidebarLeftIcon,
  undo: Undo02Icon,
  split: SplitIcon,
  maximize: CenterFocusIcon,
  arrowUpRight: ArrowUpRight01Icon,
  arrowUp: ArrowUp01Icon,
  edit: PencilEdit01Icon,
  calendar: Calendar01Icon,
  dashboard: DashboardSquare01Icon,
  chart: ChartIcon,
  settings: Settings01Icon,
  sun: Sun01Icon,
  moon: Moon02Icon,
  eye: ViewIcon,
  eyeOff: ViewOffIcon,
  volume: VolumeHighIcon,
  print: PrinterIcon,
  box: BoxIcon,
  percent: PercentIcon,
  userPlus: UserAdd01Icon,
  // food
  mail: Mail01Icon,
  key: Key01Icon,
  lock: SquareLock01Icon,
  plug: Plug01Icon,
  flask: FlaskConicalIcon,
  smile: SmileIcon,
  bellRing: Notification03Icon,
  monitor: ComputerIcon,
  // control (super admin)
  inbox: InboxIcon,
  trend: ChartIncreaseIcon,
  store: Store02Icon,
  plegar: LayoutLeftIcon,
  libroAbierto: BookOpen01Icon,
  plato: Restaurant01Icon,
  entrar: Login01Icon,
  copy: Copy01Icon,
  pause: PauseIcon,
  play: PlayIcon,
  nota: Note01Icon,
  libro: Book02Icon,
  bank: BankIcon,
  shield: Shield01Icon,
  mobile: SmartPhone01Icon,
  devices: LaptopPhoneSyncIcon,
  sol: Sun03Icon,
};

export type IconName = keyof typeof ICON_PATHS;

export function Icon(props: IconProps) {
  return pintarIcono(ICON_PATHS, props);
}
