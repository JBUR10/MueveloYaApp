// src/services/__tests__/tarifa.test.ts
// Pruebas unitarias de la fórmula de tarifa (RN-006, RF-008).
// Cubre CP-006 (cálculo del costo estimado) y CP-037 (recargo por tipo de carga).
import { describe, expect, test } from "@jest/globals";
import {
  calcularRecargoCarga,
  calcularTarifa,
  formatearPesos,
  KM_INCLUIDOS,
  PRECIO_AYUDANTE,
  PRECIO_KM_ADICIONAL,
  PRECIO_PISO,
  TARIFA_BASE,
} from "../tarifa";

describe("CP-006 · calcularTarifa (RN-006)", () => {
  test("constantes de la fórmula", () => {
    expect(TARIFA_BASE).toBe(120_000);
    expect(KM_INCLUIDOS).toBe(5);
    expect(PRECIO_KM_ADICIONAL).toBe(20_000);
    expect(PRECIO_AYUDANTE).toBe(20_000);
    expect(PRECIO_PISO).toBe(10_000);
  });

  test("hasta 5 km cobra solo la tarifa base", () => {
    expect(calcularTarifa(5, 0, 0).total).toBe(120_000);
    expect(calcularTarifa(1, 0, 0).total).toBe(120_000);
    expect(calcularTarifa(0, 0, 0).total).toBe(120_000);
  });

  test("km adicionales se cobran de forma proporcional", () => {
    expect(calcularTarifa(7.5, 0, 0).total).toBe(170_000);
    expect(calcularTarifa(7.3, 0, 0).valorKm).toBe(46_000); // 2,3 km = 46.000
    expect(calcularTarifa(10, 0, 0).total).toBe(220_000);
  });

  test("la distancia se redondea a 2 decimales", () => {
    expect(calcularTarifa(5.004, 0, 0).total).toBe(120_000);
    expect(calcularTarifa(5.006, 0, 0).total).toBe(120_200);
  });

  test("suma ayudantes y pisos", () => {
    expect(calcularTarifa(5, 2, 0).total).toBe(160_000);
    expect(calcularTarifa(5, 0, 3).total).toBe(150_000);
    expect(calcularTarifa(12, 2, 3)).toEqual({
      base: 120_000,
      kmAdicionales: 7,
      valorKm: 140_000,
      valorAyudantes: 40_000,
      valorPisos: 30_000,
      total: 330_000,
    });
  });

  test("valores negativos no restan al total", () => {
    expect(calcularTarifa(-4, -2, -1).total).toBe(120_000);
  });
});

describe("CP-037 · calcularRecargoCarga (15 % frágil, 20 % extrapesado sobre 120.000)", () => {
  test("envío y acarreo usan el tipo de carga", () => {
    expect(calcularRecargoCarga("Envío", "estandar", false, false)).toBe(0);
    expect(calcularRecargoCarga("Envío", "fragil", false, false)).toBe(18_000);
    expect(calcularRecargoCarga("Acarreo", "extrapesado", false, false)).toBe(24_000);
  });

  test("envío y acarreo ignoran los indicadores de trasteo", () => {
    expect(calcularRecargoCarga("Envío", "estandar", true, true)).toBe(0);
  });

  test("trasteo y mudanza usan los indicadores y se acumulan", () => {
    expect(calcularRecargoCarga("Trasteo", "estandar", false, false)).toBe(0);
    expect(calcularRecargoCarga("Trasteo", "estandar", true, false)).toBe(18_000);
    expect(calcularRecargoCarga("Mudanza", "estandar", false, true)).toBe(24_000);
    expect(calcularRecargoCarga("Mudanza", "estandar", true, true)).toBe(42_000);
  });
});

describe("formatearPesos", () => {
  test("formatea con separador de miles", () => {
    expect(formatearPesos(226_000)).toBe("$ 226.000");
    expect(formatearPesos(1_234_567)).toBe("$ 1.234.567");
    expect(formatearPesos(999)).toBe("$ 999");
    expect(formatearPesos(0)).toBe("$ 0");
  });

  test("valores no válidos devuelven un guion", () => {
    expect(formatearPesos(null)).toBe("—");
    expect(formatearPesos(undefined)).toBe("—");
    expect(formatearPesos(NaN)).toBe("—");
  });
});
