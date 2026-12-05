import { describe, it, expect } from "vitest";
import { RequestType, RequestStatus, Priority, TaskStatus, AssetStatus, UnresolvedAssetStatus, EmployeeAssetType, CatalogItemType, FormBlockType, FormAnswerType } from "~/server/db";

describe("server/db enum re-exports", () => {
  it("RequestType exports runtime values", () => {
    expect(RequestType.ONBOARDING).toBe("ONBOARDING");
    expect(RequestType.DEPARTURE).toBe("DEPARTURE");
  });

  it("RequestStatus exports runtime values", () => {
    expect(RequestStatus.PENDING).toBe("PENDING");
    expect(RequestStatus.IN_PROGRESS).toBe("IN_PROGRESS");
    expect(RequestStatus.COMPLETE).toBe("COMPLETE");
    expect(RequestStatus.OVERDUE).toBe("OVERDUE");
    expect(RequestStatus.BLOCKED).toBe("BLOCKED");
  });

  it("Priority exports runtime values", () => {
    expect(Priority.URGENT).toBe("URGENT");
    expect(Priority.STANDARD).toBe("STANDARD");
    expect(Priority.LOW).toBe("LOW");
  });

  it("TaskStatus exports runtime values", () => {
    expect(TaskStatus.PENDING).toBe("PENDING");
    expect(TaskStatus.COMPLETE).toBe("COMPLETE");
  });

  it("AssetStatus exports runtime values", () => {
    expect(AssetStatus.AVAILABLE).toBe("AVAILABLE");
    expect(AssetStatus.ASSIGNED).toBe("ASSIGNED");
    expect(AssetStatus.IN_REPAIR).toBe("IN_REPAIR");
    expect(AssetStatus.RETIRED).toBe("RETIRED");
    expect(AssetStatus.UNRESOLVED).toBe("UNRESOLVED");
  });

  it("UnresolvedAssetStatus exports runtime values", () => {
    expect(UnresolvedAssetStatus.OPEN).toBe("OPEN");
    expect(UnresolvedAssetStatus.RESOLVED).toBe("RESOLVED");
    expect(UnresolvedAssetStatus.DISMISSED).toBe("DISMISSED");
  });

  it("EmployeeAssetType exports runtime values", () => {
    expect(EmployeeAssetType.LAPTOP).toBe("LAPTOP");
    expect(EmployeeAssetType.PHONE).toBe("PHONE");
    expect(EmployeeAssetType.TABLET).toBe("TABLET");
    expect(EmployeeAssetType.OTHER).toBe("OTHER");
  });

  it("CatalogItemType exports runtime values", () => {
    expect(CatalogItemType.LOGICIEL).toBe("LOGICIEL");
    expect(CatalogItemType.EQUIPEMENT).toBe("EQUIPEMENT");
    expect(CatalogItemType.TACHE_SYSTEME).toBe("TACHE_SYSTEME");
  });

  it("FormBlockType exports runtime values", () => {
    expect(FormBlockType.QUESTION).toBe("QUESTION");
    expect(FormBlockType.TASK_SECTION).toBe("TASK_SECTION");
    expect(FormBlockType.INFO_FIELD).toBe("INFO_FIELD");
    expect(FormBlockType.SUB_TEMPLATE).toBe("SUB_TEMPLATE");
    expect(FormBlockType.EQUIPMENT).toBe("EQUIPMENT");
  });

  it("FormAnswerType exports runtime values", () => {
    expect(FormAnswerType.RADIO).toBe("RADIO");
    expect(FormAnswerType.TEXT).toBe("TEXT");
    expect(FormAnswerType.AUTOCOMPLETE_EMPLOYEE).toBe("AUTOCOMPLETE_EMPLOYEE");
    expect(FormAnswerType.DROPDOWN).toBe("DROPDOWN");
    expect(FormAnswerType.MULTISELECT).toBe("MULTISELECT");
    expect(FormAnswerType.DATE).toBe("DATE");
  });
});
