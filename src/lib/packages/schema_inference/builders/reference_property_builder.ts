/* eslint-disable @typescript-eslint/no-unused-vars */
import type { Property } from "../../firecms_core/types/properties";
import { findCommonInitialStringInPath } from "../strings";
import type { InferencePropertyBuilderProps } from "../types";

// Referenz: Pfad der Ziel-Collection aus den Werten, sonst ein auffälliger Platzhalter.
export function buildReferenceProperty({
                                        totalDocsCount,
                                        valuesResult
                                    }: InferencePropertyBuilderProps): Property {

    const property: Property = {
        dataType: "reference",
        path: findCommonInitialStringInPath(valuesResult) ?? "!!!FIX_ME!!!",
    };

    return property;
}
