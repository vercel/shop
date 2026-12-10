export interface Money {
  amount: string;
  currencyCode: string;
}

export interface UnitPrice {
  price: Money;
  referenceUnit: UnitPriceUnit;
  referenceValue: number;
}

export type UnitPriceUnit =
  | "CL"
  | "CM"
  | "FLOZ"
  | "FT"
  | "FT2"
  | "G"
  | "GAL"
  | "IN"
  | "ITEM"
  | "KG"
  | "L"
  | "LB"
  | "M"
  | "M2"
  | "M3"
  | "MG"
  | "ML"
  | "MM"
  | "OZ"
  | "PT"
  | "QT"
  | "YD";
