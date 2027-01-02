/* eslint-disable @typescript-eslint/no-explicit-any */
import type { DataType } from "../firecms_core/types/properties";

// Zwischenergebnis des Zählens, nur intern. Form siehe increaseTypeCount.
export type TypesCount = {
    number?: number,
    string?: number,
    boolean?: number,
    map?: TypesCountRecord,
    array?: TypesCount,
    date?: number,
    geopoint?: number,
    reference?: number
};

export type TypesCountRecord<K extends keyof DataType = any> = {
    [P in K]: TypesCount
};

// Gesammelte Werte eines Schlüssels: alle Werte und die Häufigkeit je Wert.
// mapValues wird gelesen, aber nie gefüllt (gefüllt wird "map", das hier fehlt).
export type ValuesCountEntry = {
    values: any[];
    valuesCount: Map<any, number>;
    mapValues?: ValuesCountRecord;
};

export type ValuesCountRecord = Record<string, ValuesCountEntry>;

// Eingabe der Builder in builders/.
export type InferencePropertyBuilderProps = {

    /**
     * Name of the property
     */
    name: string;

    /**
     * Total documents this props are built from
     */
    totalDocsCount: number;

    /**
     * How many times does each value show up
     */
    valuesResult?: ValuesCountEntry;
};
