import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChevronDown,
  Circle,
  Eye,
  EyeOff,
  Heart,
  Leaf,
  Lock,
  LogOut,
  type LucideIcon,
  Mail,
  MapPin,
  Menu,
  Phone,
  Search,
  Shield,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  User,
  UserCheck,
  Users,
  UtensilsCrossed,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  error: AlertCircle,
  check_circle: CheckCircle2,
  mail: Mail,
  lock: Lock,
  visibility: Eye,
  visibility_off: EyeOff,
  radio_button_unchecked: Circle,
  storefront: Store,
  auto_awesome: Sparkles,
  groups: Users,
  person: User,
  phone: Phone,
  badge: UserCheck,
  arrow_back: ArrowLeft,
  eco: Leaf,
  restaurant_menu: UtensilsCrossed,
  verified_user: ShieldCheck,
  admin_panel_settings: Shield,
  search: Search,
  location_on: MapPin,
  expand_more: ChevronDown,
  favorite: Heart,
  notifications: Bell,
  shopping_cart: ShoppingCart,
  menu: Menu,
  logout: LogOut,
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
