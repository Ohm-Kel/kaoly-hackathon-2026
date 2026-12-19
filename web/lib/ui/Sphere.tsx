import Image from "next/image";
import appel from "@/public/spheres/appel.webp";
import documents from "@/public/spheres/documents.webp";
import documentsShade from "@/public/spheres/documents-ombre.webp";
import froid from "@/public/spheres/froid.webp";
import interventions from "@/public/spheres/interventions.webp";
import interventionsShade from "@/public/spheres/interventions-ombre.webp";
import lundi from "@/public/spheres/lundi.webp";
import lundiShade from "@/public/spheres/lundi-ombre.webp";
import technicien from "@/public/spheres/technicien.webp";
import technicienShade from "@/public/spheres/technicien-ombre.webp";
import voix from "@/public/spheres/voix.webp";
import { cn } from "./kit";

const SPHERE = { lundi: [lundi, lundiShade], interventions: [interventions, interventionsShade], technicien: [technicien, technicienShade], documents: [documents, documentsShade],
  froid: [froid, interventionsShade], appel: [appel, interventionsShade], voix: [voix, lundiShade] } as const;
export type SphereName = keyof typeof SPHERE;
/** A glass sphere and the light it throws on the paper, as two pictures. Decorative: the link or title beside it carries the name. */
export function Sphere({ name, className, eager }: { name: SphereName; className?: string; eager?: boolean }) {
  const [ball, shade] = SPHERE[name];
  return <span className={cn("pointer-events-none relative block aspect-square select-none", className)} aria-hidden>
    <Image src={shade} alt="" sizes="(min-width: 1024px) 30rem, 60vw" loading={eager ? "eager" : "lazy"} draggable={false} className="absolute top-[45%] left-[-70%] h-[90%] w-[170%] max-w-none" />
    <Image src={ball} alt="" sizes="(min-width: 1024px) 18rem, 40vw" loading={eager ? "eager" : "lazy"} draggable={false} className="absolute inset-0 size-full transition-transform duration-500 ease-out group-hover:scale-[1.035] group-focus-visible:scale-[1.035] motion-reduce:transform-none" /></span>;
}
