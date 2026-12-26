"use client";

import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { useAccess } from "@/features/access/access-provider";
import { businessExperience, sectionsFor, workspaceSections } from "@/features/business-experience";
import { sectionIcons } from "@/components/layout/app-navigation";

export function WorkspaceHome() {
  const { snapshot } = useAccess();
  const organization = snapshot?.memberships.find((member) => member.organization.id === snapshot.activeOrganizationId)?.organization;
  if (!organization) return null;
  const experience = businessExperience[organization.businessType];
  const { operation, common } = sectionsFor(organization.businessType);
  const PrimaryIcon = sectionIcons[experience.primary];

  return <div className="space-y-9 pb-12">
    <div className="relative overflow-hidden rounded-[28px] border border-[#E4E9E7] bg-white p-7 shadow-[0_20px_50px_-38px_rgba(24,32,38,.24)] sm:p-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-35" />
      <div aria-hidden="true" className="absolute -right-24 -top-32 size-80 rounded-full bg-[#DDF6E8]/55 blur-3xl" />
      <div className="relative">
        <p className="inline-flex items-center gap-2 rounded-full border border-[#DDF6E8] bg-[#EFFBF4] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.17em] text-[#35645D]"><PrimaryIcon size={15} weight="duotone" /> {experience.heading}</p>
        <h1 className="mt-5 max-w-2xl text-3xl font-bold tracking-[-0.045em] sm:text-4xl">Inicio de {organization.name}</h1>
        <p className="mt-4 max-w-xl text-sm leading-7 text-[#667078]">{experience.description}</p>
        <Link href={workspaceSections[experience.primary].href} className="mt-7 inline-flex h-11 items-center gap-3 rounded-xl bg-[#182026] px-5 text-sm font-bold text-white hover:bg-[#2A3742] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#438C78]">{experience.action} <ArrowRight size={17} /></Link>
      </div>
    </div>
    <section aria-labelledby="workspace-sections-title">
      <h2 id="workspace-sections-title" className="mb-4 text-xl font-bold tracking-tight">Herramientas del negocio</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[...operation, ...common].map((key) => {
          const item = workspaceSections[key];
          const Icon = sectionIcons[key];
          return <Link key={key} href={item.href} className="group flex min-h-36 flex-col rounded-2xl border border-[#E4E9E7] bg-white p-5 shadow-sm hover:border-[#BFD7CC] focus-visible:outline-2 focus-visible:outline-[#438C78]">
            <div className="flex items-start justify-between"><span className="flex size-11 items-center justify-center rounded-xl bg-[#DDF6E8] text-[#438C78]"><Icon size={22} /></span><ArrowRight size={17} className="text-[#9AA7A5]" /></div>
            <h3 className="mt-4 text-sm font-bold">{item.label}</h3><p className="mt-1 text-sm leading-6 text-[#667078]">{key === "clients" && organization.businessType === "HOSPITALITY" ? "Consultá los contactos de tus huéspedes." : item.description}</p>
          </Link>;
        })}
      </div>
    </section>
    {experience.pending.length ? <section className="rounded-2xl border border-[#E4E9E7] bg-white p-5"><h2 className="font-bold">Funciones pendientes</h2><ul className="mt-2 space-y-1 text-sm text-[#667078]">{experience.pending.map((item) => <li key={item}>{item}</li>)}</ul></section> : null}
  </div>;
}
