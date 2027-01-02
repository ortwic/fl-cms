import type { PropertyValidationSchema } from "../../firecms_core/types/properties";
import type { InferencePropertyBuilderProps } from "../types";

// required, wenn es so viele Werte wie Dokumente gibt. false, 0 und "" wurden nicht gesammelt
// und gelten daher als fehlend. Bei Listen werden Elemente mit Dokumenten verglichen.
export function buildValidation({
                                    totalDocsCount,
                                    valuesResult
                                }: InferencePropertyBuilderProps): PropertyValidationSchema | undefined {

    if (valuesResult) {
        const totalEntriesCount = valuesResult.values.length;
        if (totalDocsCount === totalEntriesCount)
            return {
                required: true
            }
    }

    return undefined;
}
