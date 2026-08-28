import { describe, expect, it } from "vitest";
import { sapBusinessTools } from "../sap-tools.registry.js";
import { buildSapToolCall, getSapToolMapping, listSapToolMappings } from "../sap-tool-mapping.js";

describe("SAP business tool mapping", () => {
  it("maps every first-version Business Tool exactly once", () => {
    const mappings = listSapToolMappings();

    expect(mappings.map((mapping) => mapping.toolName).sort()).toEqual(sapBusinessTools.map((tool) => tool.name).sort());
    expect(new Set(mappings.map((mapping) => mapping.toolName)).size).toBe(sapBusinessTools.length);
    expect(mappings.every((mapping) => mapping.allowsDirectPaymentExecution === false)).toBe(true);
  });

  it("maps goods receipt posting to an internal SAP write call with commit", () => {
    const call = buildSapToolCall("post_goods_receipt", {
      purchaseOrderNumber: "4500001234",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      storageLocation: "0001"
    });

    expect(call).toMatchObject({
      functionName: "BAPI_GOODSMVT_CREATE",
      intent: "write",
      commit: true
    });
    expect(call.payload).toMatchObject({
      GOODSMVT_CODE: { GM_CODE: "01" },
      GOODSMVT_HEADER: expect.objectContaining({
        PSTNG_DATE: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        DOC_DATE: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)
      }),
      GOODSMVT_ITEM: {
        item: [
          expect.objectContaining({
            PO_NUMBER: "4500001234",
            PO_ITEM: "00010",
            MATERIAL: "HT-1000",
            PLANT: "1000",
            STGE_LOC: "0001",
            MOVE_TYPE: "101",
            MVT_IND: "B"
          })
        ]
      }
    });
    expect(call.payload).not.toHaveProperty("TESTRUN");
  });

  it("builds the standard PO item change indicators and delivery schedule", () => {
    const call = buildSapToolCall("create_purchase_order", {
      vendor: "100012",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      deliveryDate: "2026-12-15"
    });

    expect(call.payload).toMatchObject({
      POHEADER: { VENDOR: "100012", DOC_TYPE: "NB" },
      POHEADERX: { VENDOR: "X", DOC_TYPE: "X" },
      POITEM: {
        item: [expect.objectContaining({ PO_ITEM: "00010", MATERIAL: "HT-1000", QUANTITY: 5, PLANT: "1000" })]
      },
      POITEMX: {
        item: [expect.objectContaining({ PO_ITEM: "00010", PO_ITEMX: "X", MATERIAL: "X", QUANTITY: "X", PLANT: "X" })]
      },
      POSCHEDULE: {
        item: [expect.objectContaining({ PO_ITEM: "00010", SCHED_LINE: "0001", DELIVERY_DATE: "2026-12-15", QUANTITY: 5 })]
      },
      POSCHEDULEX: {
        item: [expect.objectContaining({ PO_ITEM: "00010", SCHED_LINE: "0001", DELIVERY_DATE: "X", QUANTITY: "X" })]
      }
    });
  });

  it("builds invoice item references instead of sending only a PO number", () => {
    const call = buildSapToolCall("verify_invoice", {
      invoiceNumber: "INV-DEV-0001",
      purchaseOrderNumber: "4500001234",
      purchaseOrderItem: "00010",
      amount: 7140,
      currency: "EUR",
      quantity: 5,
      unit: "EA"
    });

    expect(call.payload).toMatchObject({
      HEADERDATA: expect.objectContaining({ REF_DOC_NO: "INV-DEV-0001", GROSS_AMOUNT: 7140, CURRENCY: "EUR" }),
      ITEMDATA: {
        item: [
          expect.objectContaining({
            INVOICE_DOC_ITEM: "000001",
            PO_NUMBER: "4500001234",
            PO_ITEM: "00010",
            ITEM_AMOUNT: 7140,
            QUANTITY: 5,
            PO_UNIT: "EA"
          })
        ]
      }
    });
  });

  it("keeps goods receipt simulation read-only with test-run payload", () => {
    const call = buildSapToolCall("simulate_goods_receipt", {
      purchaseOrderNumber: "4500001234",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      storageLocation: "0001"
    });

    expect(call).toMatchObject({
      functionName: "BAPI_GOODSMVT_CREATE",
      intent: "read",
      commit: false,
      allowsDirectPaymentExecution: false,
      payload: expect.objectContaining({
        TESTRUN: "X"
      })
    });
  });

  it("keeps payment proposal mapping separate from direct payment execution", () => {
    const mapping = getSapToolMapping("create_payment_proposal");

    expect(mapping.intent).toBe("write");
    expect(mapping.commit).toBe(false);
    expect(mapping.allowsDirectPaymentExecution).toBe(false);
    expect(mapping.functionName).not.toMatch(/PAYMENT_RUN|PAY_EXEC|F110_RUN/i);
  });

  it("does not expose SAP selector details through business tool names", () => {
    expect(getSapToolMapping("query_payment_status").toolName).toBe("query_payment_status");
    expect(getSapToolMapping("query_payment_status").toolName).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc/i);
  });
});
