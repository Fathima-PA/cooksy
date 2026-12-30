import { MaterialIcon } from "../atoms/MaterialIcon";

export function Footer() {
  return (
    <footer className="bg-surface-card border-t border-outline-variant pt-12 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Column 1: Brand */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-on-primary"
                aria-hidden="true"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <title>Cooksy logo</title>
                  <path
                    d="M12 3C7.5 3 4 6.5 4 11C4 15.5 7.5 19 12 19C16.5 19 20 15.5 20 11"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <path d="M15 4C17.5 4 20 6 20 9C17 9 15 7 15 4Z" fill="#8BBF79" />
                  <circle cx="12" cy="11" r="2.5" fill="#F2A65A" />
                </svg>
              </div>
              <span className="font-headline text-headline-md text-primary">Cooksy</span>
            </div>
            <p className="font-body text-body-md text-on-surface-muted">
              Your everyday destination for fresh groceries, AI-powered recipes and food
              inspiration.
            </p>
          </div>

          {/* Column 2: Explore */}
          <div className="flex flex-col gap-3">
            <h3 className="font-headline text-title-md text-on-surface-card">Explore</h3>
            <ul className="flex flex-col gap-2 font-body text-body-md text-on-surface-muted">
              <li>
                <a href="#top" className="hover:text-primary">
                  Home
                </a>
              </li>
              <li>
                <a href="#shops" className="hover:text-primary">
                  Grocery Shops
                </a>
              </li>
              <li>
                <a href="#products" className="hover:text-primary">
                  Products
                </a>
              </li>
              <li>
                <a href="#ai-recipes" className="hover:text-primary">
                  AI Recipes
                </a>
              </li>
              <li>
                <a href="#community" className="hover:text-primary">
                  Food Community
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Support */}
          <div className="flex flex-col gap-3">
            <h3 className="font-headline text-title-md text-on-surface-card">Support</h3>
            <ul className="flex flex-col gap-2 font-body text-body-md text-on-surface-muted">
              <li>
                <a href="#products" className="hover:text-primary">
                  Help Center
                </a>
              </li>
              <li>
                <a href="#shops" className="hover:text-primary">
                  Contact Us
                </a>
              </li>
              <li>
                <a href="#ai-recipes" className="hover:text-primary">
                  FAQs
                </a>
              </li>
              <li>
                <a href="#shops" className="hover:text-primary">
                  Delivery Information
                </a>
              </li>
              <li>
                <a href="/cart" className="hover:text-primary">
                  Order Support
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Legal */}
          <div className="flex flex-col gap-3">
            <h3 className="font-headline text-title-md text-on-surface-card">Legal</h3>
            <ul className="flex flex-col gap-2 font-body text-body-md text-on-surface-muted">
              <li>
                <a href="#top" className="hover:text-primary">
                  About Us
                </a>
              </li>
              <li>
                <a href="#top" className="hover:text-primary">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="#top" className="hover:text-primary">
                  Terms and Conditions
                </a>
              </li>
              <li>
                <a href="#top" className="hover:text-primary">
                  Refund Policy
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-outline-variant flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-body text-body-sm text-on-surface-muted">
            © 2026 Cooksy. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-on-surface-muted">
            <a href="#community" aria-label="Cooksy on Instagram" className="hover:text-primary">
              <MaterialIcon name="photo_camera" />
            </a>
            <a href="#community" aria-label="Cooksy on YouTube" className="hover:text-primary">
              <MaterialIcon name="smart_display" />
            </a>
            <a href="#community" aria-label="Share Cooksy" className="hover:text-primary">
              <MaterialIcon name="share" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
