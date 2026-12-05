import { Html, Head, Body, Container, Heading, Text, Button, Section, Hr } from "@react-email/components";
import { render } from "@react-email/render";
import React from "react";

interface Props {
  employeeName: string;
  requestType: string;
  department: string;
  dueDate: string;
  priority: string;
  requestId: string;
  createdBy: string;
}

export default function NewRequest({
  employeeName,
  requestType,
  department,
  dueDate,
  priority,
  requestId,
  createdBy,
}: Props) {
  return (
    <Html>
      <Head />
      <Body style={{ fontFamily: "Arial, sans-serif", backgroundColor: "#f4f4f4", margin: 0, padding: 20 }}>
        <Container style={{ maxWidth: "600px", margin: "0 auto", backgroundColor: "#ffffff", borderRadius: 8, padding: 20 }}>
          <Heading style={{ color: "#333333", fontSize: "24px", marginBottom: "16px" }}>
            Nouvelle Demande {requestType === "ONBOARDING" ? "d'Onboarding" : "de Départ"}
          </Heading>

          <Section style={{ marginBottom: "20px" }}>
            <Text style={{ fontSize: "16px", color: "#666666", marginBottom: "12px" }}>
              Bonjour,
            </Text>
            <Text style={{ fontSize: "16px", color: "#666666", marginBottom: "12px" }}>
              Une nouvelle demande a été créée par {createdBy} pour :
            </Text>
          </Section>

          <Section style={{ backgroundColor: "#f8f9fa", padding: "16px", borderRadius: 6, marginBottom: "20px" }}>
            <Text style={{ fontSize: "16px", color: "#333333", marginBottom: "8px" }}>
              <strong>Employé :</strong> {employeeName}
            </Text>
            <Text style={{ fontSize: "16px", color: "#333333", marginBottom: "8px" }}>
              <strong>Département :</strong> {department}
            </Text>
            <Text style={{ fontSize: "16px", color: "#333333", marginBottom: "8px" }}>
              <strong>Type :</strong> {requestType === "ONBOARDING" ? "Onboarding" : "Départ"}
            </Text>
            <Text style={{ fontSize: "16px", color: "#333333", marginBottom: "8px" }}>
              <strong>Priorité :</strong> {priority}
            </Text>
            <Text style={{ fontSize: "16px", color: "#333333", marginBottom: "0" }}>
              <strong>Date limite :</strong> {dueDate}
            </Text>
          </Section>

          <Hr />

          <Section style={{ textAlign: "center", marginBottom: "20px" }}>
            <Button
              href={`https://your-app.com/requests/${requestId}`}
              style={{
                backgroundColor: "#007bff",
                color: "#ffffff",
                padding: "12px 24px",
                textDecoration: "none",
                borderRadius: 6,
                fontSize: "16px",
                fontWeight: "bold",
              }}
            >
              Voir la demande
            </Button>
          </Section>

          <Section>
            <Text style={{ fontSize: "14px", color: "#999999", marginBottom: "0" }}>
              Cet email a été généré automatiquement par ProvisionFlow.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export async function renderTemplate(props: Props): Promise<{ html: string; text: string }> {
  const html = await render(<NewRequest {...props} />);
  const text = await render(<NewRequest {...props} />, { plainText: true });
  return { html, text };
}
