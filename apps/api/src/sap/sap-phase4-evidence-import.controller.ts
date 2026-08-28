import { Body, Controller, Headers, Inject, Post } from "@nestjs/common";
import { assertAdminRole } from "../platform/auth/role-policy.js";
import {
  SapPhase4EvidenceImportService,
  type SapPhase4EvidenceImportBatchInput,
  type SapPhase4EvidenceImportInput
} from "./sap-phase4-evidence-import.service.js";

@Controller("sap-phase4-evidence")
export class SapPhase4EvidenceImportController {
  constructor(@Inject(SapPhase4EvidenceImportService) private readonly evidenceImport: SapPhase4EvidenceImportService) {}

  @Post("import")
  importEvidence(
    @Headers("x-sap-agent-role") role: string | undefined,
    @Headers("x-sap-agent-account") account: string | undefined,
    @Body() body: SapPhase4EvidenceImportInput
  ) {
    assertAdminRole(role);
    return this.evidenceImport.importEvidence(body, account);
  }

  @Post("import-batch")
  importBatch(
    @Headers("x-sap-agent-role") role: string | undefined,
    @Headers("x-sap-agent-account") account: string | undefined,
    @Body() body: SapPhase4EvidenceImportBatchInput
  ) {
    assertAdminRole(role);
    return this.evidenceImport.importBatch(body, account);
  }
}
