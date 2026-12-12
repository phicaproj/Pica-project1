"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Sun, Moon, ScanSearch } from "lucide-react";
import Navbar from "@/components/Navbar";
import Link from "next/link";
import { ThemeProvider, useTheme } from "@/components/ThemeContext";
import { ToastProvider } from "@/components/ToastContext";

const navItems = [
  { label: "Home", href: "/" },
  { label: "Free Scan", href: "/pages/freescan" },
  { label: "Pricing", href: "/pages/pricing" },
  { label: "Support", href: "/pages/contact" },
];

// Animation patterns to cycle through for variety
const SECTION_ANIMS = ["anim-fade-up", "anim-fade-scale", "anim-zoom-bloom"];

function useScrollAnimations(containerRef: React.RefObject<HTMLElement | null>) {
  const pathname = usePathname();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Respect reduced motion — skip JS animation setup entirely.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Small delay so the DOM settles after route change
    const timeout = setTimeout(() => {
      // ── Sections: fade/scale/zoom on scroll ──
      const sections = container.querySelectorAll("section");
      sections.forEach((section) => {
        section.classList.add("anim-hidden");
      });

      // ── Grid children: staggered reveal ──
      const grids = container.querySelectorAll(
        ".grid > div, .grid > a, .grid > button, .space-y-3 > button, .space-y-3 > a"
      );
      grids.forEach((el) => {
        (el as HTMLElement).classList.add("anim-hidden");
      });

      // ── Cards with borders: hover lift ──
      const cards = container.querySelectorAll(
        ".rounded-2xl[class*='border'], .rounded-xl[class*='border'], .rounded-3xl[class*='border']"
      );
      cards.forEach((card) => {
        card.classList.add("anim-card-hover");
      });

      // ── Buttons with bg-[#f97316]: pulse on hover ──
      const buttons = container.querySelectorAll(
        "a[class*='bg-[#f97316]'], button[class*='bg-[#f97316]']"
      );
      buttons.forEach((btn) => {
        btn.classList.add("anim-btn-pulse");
      });

      // ── Intersection Observer for sections ──
      const sectionObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const el = entry.target as HTMLElement;
            const idx = Array.from(sections).indexOf(el);
            const animClass = SECTION_ANIMS[idx % SECTION_ANIMS.length];
            if (entry.isIntersecting) {
              el.classList.remove("anim-hidden");
              el.classList.add(animClass);
              sectionObserver.unobserve(el); // Only animate once
            }
          });
        },
        { threshold: 0, rootMargin: "0px 0px -40px 0px" }
      );

      sections.forEach((section) => sectionObserver.observe(section));

      // ── Intersection Observer for grid children (staggered) ──
      const gridObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const el = entry.target as HTMLElement;
            const parent = el.parentElement;
            const siblings = parent
              ? Array.from(parent.children)
              : [];
            const sibIdx = siblings.indexOf(el);
            const delay = Math.min(sibIdx, 5); // max 6 stagger levels
            const delayClass = `anim-delay-${delay + 1}`;

            if (entry.isIntersecting) {
              el.classList.remove("anim-hidden");
              el.classList.add("anim-fade-up", delayClass);
              gridObserver.unobserve(el); // Only animate once
            }
          });
        },
        { threshold: 0, rootMargin: "0px 0px -20px 0px" }
      );

      grids.forEach((el) => gridObserver.observe(el));

      return () => {
        sectionObserver.disconnect();
        gridObserver.disconnect();
      };
    }, 50);

    return () => clearTimeout(timeout);
  }, [pathname, containerRef]);
}

function LayoutInner({ children }: { children: React.ReactNode }) {
  const { dark, setDark } = useTheme();
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement | null>(null);
  const isDashboard = pathname.startsWith("/dashboard");
  const isAdmin = pathname.startsWith("/admin");
  const isAuth = pathname.startsWith("/Auth");

  useScrollAnimations(mainRef);

  // Dashboard and Admin each have their own layout — skip the site Navbar
  if (isDashboard || isAdmin) {
    return (
      <div className="min-h-screen">
        {children}
      </div>
    );
  }

  // Auth pages render full-bleed with no site navbar
  if (isAuth) {
    return (
      <div className="min-h-screen">
        {children}
      </div>
    );
  }

  return (
    <div
      className={
        dark
          ? "bg-[#0d1117] text-white min-h-screen overflow-x-hidden"
          : "bg-white text-gray-900 min-h-screen overflow-x-hidden"
      }
    >
      <Navbar dark={dark} setDark={setDark} navItems={navItems} isFixed={true} />
      <main
        key={pathname}
        ref={mainRef}
        className="animate-page-in"
      >
        {children}
      </main>

      {/* Bottom-right floating actions stack (mobile). CTA stays most accessible. */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 lg:hidden">
        {pathname === "/" && (
          <Link
            href="/pages/generaltest"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-[#f97316] hover:bg-orange-600 text-white shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all hover:-translate-y-1 group"
          >
            <ScanSearch className="w-5 h-5 mb-0.5" />
            <span className="text-[9px] font-black uppercase tracking-wider text-center max-w-[70px] leading-tight">Start Free Scan</span>
          </Link>
        )}
        <button
          aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          onClick={() => setDark(!dark)}
          className="w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition"
          style={{
            backgroundColor: dark ? "#1c2333" : "#f3f4f6",
            border: dark ? "1px solid rgba(255,255,255,0.1)" : "1px solid rgba(0,0,0,0.1)",
            color: dark ? "#d1d5db" : "#374151",
          }}
        >
          {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>
    </div>
  );
}

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider>
      <ToastProvider>
      <LayoutInner>{children}</LayoutInner>
          </ToastProvider>
    </ThemeProvider>
  );
}

