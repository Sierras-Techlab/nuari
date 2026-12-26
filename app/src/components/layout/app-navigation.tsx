"use client";

import { CalendarDots } from "@phosphor-icons/react/dist/csr/CalendarDots";
import { AddressBook } from "@phosphor-icons/react/dist/csr/AddressBook";
import { House } from "@phosphor-icons/react/dist/csr/House";
import { SquaresFour } from "@phosphor-icons/react/dist/csr/SquaresFour";
import { UsersThree } from "@phosphor-icons/react/dist/csr/UsersThree";
import { UserCircle } from "@phosphor-icons/react/dist/csr/UserCircle";
import { Wallet } from "@phosphor-icons/react/dist/csr/Wallet";
import { Gear } from "@phosphor-icons/react/dist/csr/Gear";
import { Bed } from "@phosphor-icons/react/dist/csr/Bed";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { sectionsFor, workspaceSections } from "@/features/business-experience";
import type { BusinessType, OrganizationRole } from "@/lib/api/contracts";

export const sectionIcons = { home: House, agenda: CalendarDots, services: SquaresFour, staff: UserCircle, reservations: Bed, clients: AddressBook, cash: Wallet, team: UsersThree, settings: Gear };

export function AppNavigation({ businessType = "SERVICES", role, onNavigate }: { businessType?: BusinessType; role?: OrganizationRole; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { operation, common } = sectionsFor(businessType, role);
  const items = ["home" as const, ...operation, ...common];

  return (
    <nav aria-label="Navegación de la aplicación" className="space-y-1.5">
      {items.map((key, index) => {
        const item = workspaceSections[key];
        const Icon = sectionIcons[key];
        const active = pathname === item.href;
        return (
          <div key={item.href}>
            {index === 0 || index === 1 && operation.length > 0 || index === operation.length + 1 ? (
              <p
                className={cn(
                  "px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#829594]",
                  index > 0 && "pt-6",
                )}
              >
                {index === 0 ? "Espacio de trabajo" : index === operation.length + 1 ? "Gestión" : "Operación"}
              </p>
            ) : null}
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "group flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DDF6E8]",
                active
                  ? "bg-[#DDF6E8] text-[#182026] shadow-[0_8px_24px_-16px_rgba(0,0,0,.55)]"
                  : "text-[#B4C1C0] hover:bg-white/8 hover:text-white",
              )}
            >
              <Icon
                size={19}
                weight={active ? "fill" : "regular"}
                aria-hidden="true"
                className={
                  active
                    ? "text-[#438C78]"
                    : "text-[#9BAEAD] group-hover:text-white"
                }
              />
              <span>{item.label}</span>
              {active ? (
                <span
                  className="ml-auto size-1.5 rounded-full bg-[#438C78]"
                  aria-hidden="true"
                />
              ) : null}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}
