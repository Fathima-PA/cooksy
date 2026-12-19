import {
  AlertCircle,
  ArrowLeft,
  AtSign,
  Bell,
  Bike,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardList,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Heart,
  History,
  KeyRound,
  Leaf,
  LocateFixed,
  Lock,
  LogOut,
  type LucideIcon,
  Mail,
  MapPin,
  Menu,
  Phone,
  PhoneCall,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Truck,
  User,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  error: AlertCircle,
  check_circle: CheckCircle2,
  mail: Mail,
  lock: Lock,
  lock_reset: KeyRound,
  visibility: Eye,
  visibility_off: EyeOff,
  radio_button_unchecked: Circle,
  storefront: Store,
  store: Store,
  auto_awesome: Sparkles,
  groups: Users,
  person: User,
  phone: Phone,
  call: Phone,
  phone_in_talk: PhoneCall,
  alternate_email: AtSign,
  badge: UserCheck,
  category: Tag,
  arrow_back: ArrowLeft,
  eco: Leaf,
  restaurant_menu: UtensilsCrossed,
  verified_user: ShieldCheck,
  admin_panel_settings: Shield,
  search: Search,
  location_on: MapPin,
  pin_drop: MapPin,
  my_location: LocateFixed,
  expand_more: ChevronDown,
  favorite: Heart,
  notifications: Bell,
  shopping_cart: ShoppingCart,
  menu: Menu,
  logout: LogOut,
  description: FileText,
  id_card: CreditCard,
  two_wheeler: Bike,
  assignment: ClipboardList,
  sync_alt: RefreshCw,
  history: History,
  payments: Wallet,
  local_shipping: Truck,
};

interface MaterialIconProps {
  name: string;
  className?: string;
}

export function MaterialIcon({ name, className = "" }: MaterialIconProps) {
  const IconComponent = ICON_MAP[name] ?? Circle;
  return (
    <IconComponent
      className={`h-[18px] w-[18px] shrink-0 ${className}`.trim()}
      aria-hidden="true"
    />
  );
}
