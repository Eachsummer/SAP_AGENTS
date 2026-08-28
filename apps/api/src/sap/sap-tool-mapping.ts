type ToolInput = Record<string, unknown>;

export type SapToolIntent = "read" | "write";

type SapToolCall = {
  toolName: string;
  functionName: string;
  intent: SapToolIntent;
  commit: boolean;
  allowsDirectPaymentExecution: boolean;
  payload: Record<string, unknown>;
};

type SapToolMapping = Omit<SapToolCall, "payload"> & {
  buildPayload(input: ToolInput): Record<string, unknown>;
};

const mappings: SapToolMapping[] = [
  {
    toolName: "create_purchase_requisition",
    functionName: "BAPI_REQUISITION_CREATE",
    intent: "write",
    commit: true,
    allowsDirectPaymentExecution: false,
    buildPayload: (input) => ({
      REQUISITION_ITEMS: {
        item: [
          {
            MATERIAL: input.material,
            QUANTITY: input.quantity,
            PLANT: input.plant,
            DELIV_DATE: input.deliveryDate
          }
        ]
      }
    })
  },
  {
    toolName: "create_purchase_order",
    functionName: "BAPI_PO_CREATE1",
    intent: "write",
    commit: true,
    allowsDirectPaymentExecution: false,
    buildPayload: (input) => {
      const purchaseOrderItem = input.purchaseOrderItem ?? "00010";
      const scheduleLine = input.scheduleLine ?? "0001";

      return {
        POHEADER: {
          VENDOR: input.vendor,
          DOC_TYPE: input.documentType ?? "NB"
        },
        POHEADERX: {
          VENDOR: "X",
          DOC_TYPE: "X"
        },
        POITEM: {
          item: [
            {
              PO_ITEM: purchaseOrderItem,
              MATERIAL: input.material,
              QUANTITY: input.quantity,
              PLANT: input.plant
            }
          ]
        },
        POITEMX: {
          item: [
            {
              PO_ITEM: purchaseOrderItem,
              PO_ITEMX: "X",
              MATERIAL: "X",
              QUANTITY: "X",
              PLANT: "X"
            }
          ]
        },
        POSCHEDULE: {
          item: [
            {
              PO_ITEM: purchaseOrderItem,
              SCHED_LINE: scheduleLine,
              DELIVERY_DATE: input.deliveryDate,
              QUANTITY: input.quantity
            }
          ]
        },
        POSCHEDULEX: {
          item: [
            {
              PO_ITEM: purchaseOrderItem,
              SCHED_LINE: scheduleLine,
              DELIVERY_DATE: "X",
              QUANTITY: "X"
            }
          ]
        }
      };
    }
  },
  {
    toolName: "simulate_goods_receipt",
    functionName: "BAPI_GOODSMVT_CREATE",
    intent: "read",
    commit: false,
    allowsDirectPaymentExecution: false,
    buildPayload: (input) => buildGoodsMovementPayload(input, true)
  },
  {
    toolName: "post_goods_receipt",
    functionName: "BAPI_GOODSMVT_CREATE",
    intent: "write",
    commit: true,
    allowsDirectPaymentExecution: false,
    buildPayload: (input) => buildGoodsMovementPayload(input, false)
  },
  {
    toolName: "verify_invoice",
    functionName: "BAPI_INCOMINGINVOICE_CREATE",
    intent: "write",
    commit: true,
    allowsDirectPaymentExecution: false,
    buildPayload: (input) => ({
      HEADERDATA: {
        INVOICE_IND: "X",
        DOC_DATE: input.invoiceDate,
        REF_DOC_NO: input.invoiceNumber,
        GROSS_AMOUNT: input.amount,
        CURRENCY: input.currency
      },
      ITEMDATA: {
        item: [
          {
            INVOICE_DOC_ITEM: input.invoiceDocumentItem ?? "000001",
            PO_NUMBER: input.purchaseOrderNumber,
            PO_ITEM: input.purchaseOrderItem ?? "00010",
            ITEM_AMOUNT: input.itemAmount ?? input.amount,
            QUANTITY: input.quantity,
            PO_UNIT: input.unit
          }
        ]
      }
    })
  },
  {
    toolName: "create_payment_proposal",
    functionName: "Z_AGENT_PAYMENT_PROPOSAL_CREATE",
    intent: "write",
    commit: false,
    allowsDirectPaymentExecution: false,
    buildPayload: (input) => ({
      VENDOR: input.vendor,
      AMOUNT: input.amount,
      CURRENCY: input.currency,
      PROPOSAL_ONLY: "X"
    })
  },
  {
    toolName: "query_payment_status",
    functionName: "Z_AGENT_PAYMENT_STATUS_QUERY",
    intent: "read",
    commit: false,
    allowsDirectPaymentExecution: false,
    buildPayload: (input) => ({
      VENDOR: input.vendor,
      PROPOSAL_ID: input.paymentProposalSource ?? input.proposalId
    })
  }
];

export function getSapToolMapping(toolName: string): SapToolMapping {
  const mapping = mappings.find((item) => item.toolName === toolName);
  if (!mapping) throw new Error(`Unknown SAP tool mapping: ${toolName}`);
  return mapping;
}

export function listSapToolMappings() {
  return mappings.map(({ buildPayload: _buildPayload, ...mapping }) => mapping);
}

export function buildSapToolCall(toolName: string, input: ToolInput): SapToolCall {
  const mapping = getSapToolMapping(toolName);
  return {
    toolName: mapping.toolName,
    functionName: mapping.functionName,
    intent: mapping.intent,
    commit: mapping.commit,
    allowsDirectPaymentExecution: mapping.allowsDirectPaymentExecution,
    payload: mapping.buildPayload(input)
  };
}

function buildGoodsMovementPayload(input: ToolInput, simulate: boolean) {
  const postingDate = input.postingDate ?? formatSapDate(new Date());
  const payload: Record<string, unknown> = {
    GOODSMVT_HEADER: {
      PSTNG_DATE: postingDate,
      DOC_DATE: input.documentDate ?? postingDate
    },
    GOODSMVT_CODE: { GM_CODE: "01" },
    GOODSMVT_ITEM: {
      item: [
        {
          PO_NUMBER: input.purchaseOrderNumber,
          PO_ITEM: input.purchaseOrderItem ?? "00010",
          MATERIAL: input.material,
          ENTRY_QNT: input.quantity,
          ENTRY_UOM: input.unit,
          PLANT: input.plant,
          STGE_LOC: input.storageLocation,
          MOVE_TYPE: input.movementType ?? "101",
          MVT_IND: "B"
        }
      ]
    }
  };
  if (simulate) {
    payload.TESTRUN = "X";
  }
  return payload;
}

function formatSapDate(value: Date) {
  return value.toISOString().slice(0, 10);
}
