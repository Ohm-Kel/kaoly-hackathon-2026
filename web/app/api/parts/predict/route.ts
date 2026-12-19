import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { getIntervention, SNAPSHOT_DATE } from "@/lib/intelligence/interventions";
import { ACCURACY, knownMachine, suggestParts, understandsSymptom } from "@/lib/intelligence/parts";
export const dynamic = "force-dynamic";

const Body = z.object({
  visitId: z.string().max(40),
  symptom: z.string().trim().min(3).max(500).optional(), // the customer's words; defaults to the recorded problem
});

/** Ranks the three most likely parts. Never a diagnosis: the technician decides. */
export const POST = (req: Request) => handle(async () => {
  const body = Body.parse(await req.json());
  const visit = await getIntervention(body.visitId);
  if (!visit) return fail("Intervention introuvable", 404);
  if (!visit.equipment) return fail("Machine non identifiée : à confirmer avant de proposer une pièce", 422);
  const symptom = body.symptom ?? visit.problem;
  if (!symptom) return fail("Aucune panne décrite pour cette intervention : ajoutez les mots du client", 422);
  const { type, brand } = visit.equipment;
  if (!knownMachine(type, brand)) return fail("Pas assez de réparations passées sur ce type de machine", 422);
  if (!understandsSymptom(symptom)) return fail("Description non reconnue : décrivez la panne avec d'autres mots", 422);
  return Response.json({
    visitId: visit.id, symptom, suggestions: suggestParts({ symptom, type, brand, branch: visit.branch, technicianId: visit.technician.id }),
    accuracy: ACCURACY[visit.branch], stockDate: SNAPSHOT_DATE, stockConfirmed: false,
  });
});
