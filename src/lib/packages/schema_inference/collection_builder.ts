/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
    DataType,
    EnumValues,
    Properties,
    Property,
    StringProperty
} from "../firecms_core/types/properties";
import { mergeDeep } from "../firecms_core/util/objects";
import { resolveEnumValues } from "../firecms_core/util/resolutions";
import type {
    InferencePropertyBuilderProps,
    TypesCount,
    TypesCountRecord,
    ValuesCountEntry,
    ValuesCountRecord
} from "./types";
import { buildStringProperty } from "./builders/string_property_builder";
import { buildValidation } from "./builders/validation_builder";
import { buildReferenceProperty } from "./builders/reference_property_builder";
import { extractEnumFromValues } from "./util";

// ABLAUF (Einstieg: buildEntityPropertiesFromData)
// 1. Zählen: Für jeden Schlüssel aller Dokumente wird gezählt, welche Datentypen wie oft vorkommen
//    (typesCount), und die Werte selbst werden gesammelt (valuesCount).
// 2. Bauen: Pro Schlüssel gewinnt der häufigste Typ, daraus entsteht eine Property.
// 
// Der Aufrufer liefert die Funktion, die den Typ eines einzelnen Werts bestimmt.
export type InferenceTypeBuilder = (value: any) => DataType;

// Einstieg. Leere Dokumente werden übersprungen, zählen aber bei data.length mit.
// Das async ist ohne Wirkung, es wird auf nichts gewartet.
export async function buildEntityPropertiesFromData(data: object[], getType: InferenceTypeBuilder): Promise<Properties> {
    const typesCount: TypesCountRecord = {};
    const valuesCount: ValuesCountRecord = {};
    if (data) {
        data.forEach((entry) => {
            if (entry) {
                Object.entries(entry).forEach(([key, value]) => {
                    increaseMapTypeCount(typesCount, key, value, getType);
                    increaseValuesCount(valuesCount, key, value, getType);
                })
            }
        });
    }
    // console.log(util.inspect({ typesCount }, { showHidden: false, depth: null, colors: true }));
    return buildPropertiesFromCount(data.length, typesCount, valuesCount);
}

// Von LighterCMS nicht benutzt. Ergänzt eine bereits definierte Property anhand von Werten:
// bei Auswahlwerten werden die gefundenen Werte vor die vorhandenen gehängt (auch doppelt),
// sonst gewinnen die vorhandenen Einstellungen über die abgeleiteten.
export function buildPropertyFromData(data: any[], property: Property, getType: InferenceTypeBuilder): Property {
    const typesCount = {};
    const valuesCount: ValuesCountRecord = {};
    if (data) {
        data.forEach((entry) => {
            increaseTypeCount(property.dataType, typesCount, entry, getType);
            increaseValuesCount(valuesCount, "inferred_prop", entry, getType);
        });
    }
    const enumValues = "enumValues" in property ? resolveEnumValues(property["enumValues"] as EnumValues) : undefined;
    if (enumValues) {
        const newEnumValues = extractEnumFromValues(Array.from(valuesCount["inferred_prop"].valuesCount.keys()));
        return {
            ...property,
            enumValues: [...newEnumValues, ...enumValues]
        } as StringProperty;
    }
    const generatedProperty = buildPropertyFromCount("inferred_prop", data.length, property.dataType, typesCount, valuesCount["inferred_prop"]);
    return mergeDeep(generatedProperty, property);
}

// Von LighterCMS nicht benutzt. Sortiert Schlüssel: Wunschschlüssel, dann "title"/"name", dann
// Schlüssel, die das enthalten, dann Bilder, sonst alphabetisch.
export function buildPropertiesOrder(properties: Properties<any>, priorityKeys?: string[]): string [] {
    const lowerCasePriorityKeys = (priorityKeys ?? []).map((key) => key.toLowerCase());

    function propOrder(s: string) {
        const k = s.toLowerCase();
        if (lowerCasePriorityKeys.includes(k)) return 4;
        if (k === "title" || k === "name") return 3;
        if (k === "title" || k === "name") return 3;
        if (k.includes("title") || k.includes("name")) return 2;
        if (k.includes("image") || k.includes("picture")) return 1;
        return 0;
    }

    const keys = Object.keys(properties);
    keys.sort(); // alphabetically
    keys.sort((a, b) => {
        return propOrder(b) - propOrder(a);
    });
    return keys;
}

// Zählt einen Wert unter seinem Typ. typesCount hat je nach Typ eine andere Form:
// - einfacher Typ: eine Zahl, z. B. { string: 3 }
// - map: je Unterschlüssel wieder ein typesCount, z. B. { map: { city: { string: 3 } } }
// - array: je Elementtyp eine Zahl. Gezählt wird pro Liste nur einmal ihr häufigster Elementtyp.
//   Deshalb ist bei Maps in Listen nur { array: { map: 1 } } bekannt, ihre Felder gehen verloren.
/**
 * @param type
 * @param typesCount
 * @param fieldValue
 * @param getType
 */
function increaseTypeCount(type: DataType, typesCount: TypesCount, fieldValue: any, getType: InferenceTypeBuilder) {
    if (type === "map") {
        if (fieldValue) {
            let mapTypesCount = typesCount[type];
            if (!mapTypesCount) {
                mapTypesCount = {};
                typesCount[type] = mapTypesCount;
            }
            Object.entries(fieldValue).forEach(([key, value]) => {
                increaseMapTypeCount(mapTypesCount as TypesCountRecord, key, value, getType);
            })
        }
    } else if (type === "array") {
        let arrayTypesCount = typesCount[type];
        if (!arrayTypesCount) {
            arrayTypesCount = {};
            typesCount[type] = arrayTypesCount;
        }
        if (fieldValue && Array.isArray(fieldValue) && fieldValue.length > 0) {
            const arrayType = getMostProbableTypeInArray(fieldValue, getType); // get type of first element
            if (!arrayTypesCount[arrayType]) (arrayTypesCount[arrayType] as number) = 1;
            else (arrayTypesCount[arrayType] as number)++;
        }
    } else {
        if (!typesCount[type]) typesCount[type] = 1;
        else (typesCount[type] as number)++;
    }
}

// Zählt den Wert eines Schlüssels. null und undefined legen nur den Schlüssel an: Kommt er nie
// mit einem Wert vor, wird daraus später "string".
function increaseMapTypeCount(
    typesCountRecord: TypesCountRecord,
    key: string,
    fieldValue: any,
    getType: InferenceTypeBuilder
) {
    let typesCount: TypesCount = typesCountRecord[key];
    if (!typesCount) {
        typesCount = {};
        typesCountRecord[key] = typesCount;
    }

    if (fieldValue != null) { // Check that fieldValue is not null or undefined before proceeding
        const type = getType(fieldValue);
        increaseTypeCount(type, typesCount, fieldValue, getType);
    }
}

// Sammelt die Werte je Schlüssel, als Grundlage für die Erkennung von URL, Auswahlwerten usw.
// - map: rekursiv unter .map (gelesen wird später aber .mapValues, daher keine Erkennung in Maps)
// - array: gesammelt werden die einzelnen Elemente, nicht die Listen
// - sonst: nur "truthy" Werte, false, 0 und "" fehlen also
function increaseValuesCount(
    typeValuesRecord: ValuesCountRecord,
    key: string,
    fieldValue: any,
    getType: InferenceTypeBuilder
) {

    const dataType = getType(fieldValue);

    let valuesRecord: {
        values: any[];
        valuesCount: Map<any, number>;
        map?: ValuesCountRecord;
    } = typeValuesRecord[key];

    if (!valuesRecord) {
        valuesRecord = {
            values: [],
            valuesCount: new Map()
        };
        typeValuesRecord[key] = valuesRecord;
    }

    if (dataType === "map") {
        let mapValuesRecord: ValuesCountRecord | undefined = valuesRecord.map;
        if (!mapValuesRecord) {
            mapValuesRecord = {};
            valuesRecord.map = mapValuesRecord;
        }
        if (fieldValue)
            Object.entries(fieldValue).forEach(([key, value]) => increaseValuesCount(mapValuesRecord as ValuesCountRecord, key, value, getType))
    } else if (dataType === "array") {
        if (Array.isArray(fieldValue)) {
            fieldValue.forEach((value) => {
                valuesRecord.values.push(value);
                valuesRecord.valuesCount.set(value, (valuesRecord.valuesCount.get(value) ?? 0) + 1);
            })
        }
    } else {
        if (fieldValue) {
            valuesRecord.values.push(fieldValue);
            valuesRecord.valuesCount.set(fieldValue, (valuesRecord.valuesCount.get(fieldValue) ?? 0) + 1);
        }
    }

}

// Höchster Zähler in einem typesCount, steigt bei map und array in die Tiefe ab.
// Damit lassen sich verschachtelte Typen mit einfachen vergleichen.
function getHighestTypesCount(typesCount: TypesCount): number {
    let highestCount = 0;
    Object.entries(typesCount).forEach(([type, count]) => {
        let countValue = 0;
        if (type === "map") {
            countValue = getHighestRecordCount(count as TypesCountRecord);
        } else if (type === "array") {
            countValue = getHighestTypesCount(count as TypesCount);
        } else {
            countValue = count as number;
        }
        if (countValue > highestCount) {
            highestCount = countValue;
        }
    });

    return highestCount;
}

// Dasselbe über alle Unterschlüssel einer Map.
function getHighestRecordCount(record: TypesCountRecord): number {
    return Object.entries(record)
        .map(([key, typesCount]) => getHighestTypesCount(typesCount))
        .reduce((a, b) => Math.max(a, b), 0);
}

// Der Typ mit dem höchsten Zähler, bei Gleichstand der zuerst gezählte. Ohne Zähler "string".
function getMostProbableType(typesCount: TypesCount): DataType {
    let highestCount = -1;
    let probableType: DataType = "string"; //default
    Object.entries(typesCount).forEach(([type, count]) => {
        let countValue;
        if (type === "map") {
            countValue = getHighestRecordCount(count as TypesCountRecord);
        } else if (type === "array") {
            countValue = getHighestTypesCount(count as TypesCount);
        } else {
            countValue = count as number;
        }
        if (countValue > highestCount) {
            highestCount = countValue;
            probableType = type as DataType;
        }
    });
    return probableType;
}

// Baut eine Property aus den Zählern, rekursiv für map und array.
// Nur einfache Typen (auch Listenelemente) bekommen validation.
function buildPropertyFromCount(key: string, totalDocsCount: number, mostProbableType: DataType, typesCount: TypesCount, valuesResult?: ValuesCountEntry): Property {
    let title: string | undefined;

    if (key) {
        title = formatString(key.toLowerCase());
    }

    let result: Property | undefined = undefined;
    if (mostProbableType === "map") {

        // "Key-Value"-Erkennung: ohne Wirkung, result wird unten immer überschrieben.
        const highVariability = checkTypesCountHighVariability(typesCount);
        if (highVariability) {
            result = {
                dataType: "map",
                name: title,
                keyValue: true,
                properties: {}
            };
        }
        const properties = buildPropertiesFromCount(totalDocsCount, typesCount.map as TypesCountRecord, valuesResult ? valuesResult.mapValues : undefined);
        result = {
            dataType: "map",
            name: title,
            properties
        };
    } else if (mostProbableType === "array") {
        const arrayTypesCount = typesCount.array as TypesCount;
        const arrayMostProbableType = getMostProbableType(arrayTypesCount);
        const of = buildPropertyFromCount(key, totalDocsCount, arrayMostProbableType, arrayTypesCount, valuesResult);
        result = {
            dataType: "array",
            name: title,
            of
        };
    }
    if (!result) {
        const propertyProps: InferencePropertyBuilderProps = {
            name: key,
            totalDocsCount,
            valuesResult
        };
        if (mostProbableType === "string") {
            result = buildStringProperty(propertyProps);
        } else if (mostProbableType === "reference") {
            result = buildReferenceProperty(propertyProps);
        } else {
            result = {
                dataType: mostProbableType
            } as Property;
        }

        if (title) {
            result!.name = title;
        }

        const validation = buildValidation(propertyProps);
        if (validation) {
            result!.validation = validation;
        }
    }

    return {
        ...result!,
    };
}

// Baut für jeden Schlüssel die Property des häufigsten Typs.
function buildPropertiesFromCount(totalDocsCount: number, typesCountRecord: TypesCountRecord, valuesCountRecord?: ValuesCountRecord): Properties {
    const res: Properties = {};
    Object.entries(typesCountRecord).forEach(([key, typesCount]) => {
        const mostProbableType = getMostProbableType(typesCount);
        res[key] = buildPropertyFromCount(key, totalDocsCount, mostProbableType, typesCount, valuesCountRecord ? valuesCountRecord[key] : undefined);
    })
    return res;
}

// Höchster Zähler irgendwo unterhalb. Nur für die Key-Value-Erkennung.
function countMaxDocumentsUnder(typesCount: TypesCount) {
    let count = 0;
    Object.entries(typesCount).forEach(([type, value]) => {
        // console.log(util.inspect({ type, value }, { showHidden: false, depth: null, colors: true }));
        if (typeof value === "object") {
            count = Math.max(count, countMaxDocumentsUnder(value as TypesCountRecord));
        } else {
            count = Math.max(count, value as number);
        }
    });
    return count;
}

// Häufigster Elementtyp einer Liste (nicht nur der des ersten Elements).
function getMostProbableTypeInArray(array: any[], getType: InferenceTypeBuilder): DataType {
    const typesCount: TypesCount = {};
    array.forEach((value) => {
        increaseTypeCount(getType(value), typesCount, value, getType);
    });
    return getMostProbableType(typesCount);
}

// true, wenn mehr als die Hälfte der Unterschlüssel selten ist (unter einem Drittel des Maximums).
function checkTypesCountHighVariability(typesCount: TypesCount) {
    const maxCount = countMaxDocumentsUnder(typesCount);
    let keysWithFewValues = 0;
    Object.entries(typesCount.map ?? {})
        .forEach(([key, value]) => {
            const count = countMaxDocumentsUnder(value);
            if (count < maxCount / 3) {
                keysWithFewValues++;
            }
        });
    return keysWithFewValues / Object.entries(typesCount.map ?? {}).length > 0.5;
}

// Schlüssel zu Anzeigename: "first_name" wird "First Name". Das Trennen von camelCase greift
// nicht, weil der Aufrufer den Schlüssel schon kleingeschrieben übergibt.
function formatString(input: string): string {
    const normalized = input
        .replace(/[_-]+/g, " ")
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .toLowerCase();

    // Split the normalized string into words
    const words = normalized.split(" ");

    // Capitalize the first letter of each word and join them with a space
    const formatted = words
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");

    return formatted;
}

// Von LighterCMS nicht benutzt, es übergibt eine eigene Typbestimmung.
export function inferTypeFromValue(value: any): DataType {
    if (typeof value === "string") return "string";
    if (typeof value === "number") return "number";
    if (typeof value === "boolean") return "boolean";
    if (Array.isArray(value)) return "array";
    if (typeof value === "object") return "map";
    return "string";
}

