/* @vitest-environment jsdom */
import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RequestCard } from "./RequestCard";
import { RequestStatus, Priority, RequestType } from "~/server/db";
import type { RouterOutputs } from "~/trpc/react";

type RequestListItem = RouterOutputs["request"]["list"][number];

const baseRequest: RequestListItem = {
  id: "req_123",
  employeeName: "Alice",
  employeeDepartment: "IT",
  employeeSite: "Paris",
  type: RequestType.ONBOARDING,
  priority: Priority.URGENT,
  status: RequestStatus.PENDING,
  dueDate: new Date(),
  _count: { tasks: 0 },
  createdAt: new Date(),
  updatedAt: new Date(),
  createdById: "user_123",
  assignedTechnicianId: null,
};

describe("RequestCard", () => {
  it("renders priority and status badges", () => {
    render(<RequestCard request={baseRequest} />);
    expect(screen.getByText(/Urgent/i)).toBeTruthy();
    expect(screen.getByText(/En attente/i)).toBeTruthy();
  });
});
