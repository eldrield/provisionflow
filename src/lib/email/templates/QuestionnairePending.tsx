import { Html, Head, Body, Container, Heading, Text, Button, Section, Hr } from "@react-email/components";
import { render } from "@react-email/render";
import React from "react";

interface Props {
  employeeName: string;
  questionnaireUrl: string;
  dueDate: string;
}

export default function QuestionnairePending({ employeeName, questionnaireUrl, dueDate }: Props) {
  return (
    <Html>
      <Head />
      <Body style={{ fontFamily: "Arial, sans-serif", backgroundColor: "#f4f4f4", margin: 0, padding: 20 }}>
        <Container style={{ maxWidth: "600px", margin: "0 auto", backgroundColor: "#ffffff", borderRadius: 8, padding: 20 }}>
          <Heading style={{ color: "#333333", fontSize: "24px", marginBottom: "16px" }}>
            Questionnaire en attente
          </Heading>

          <Section style={{ marginBottom: "20px" }}>
            <Text style={{ fontSize: "16px", color: "#666666", marginBottom: "12px" }}>
              Bonjour,
            </Text>
            <Text style={{ fontSize: "16px", color: "#666666", marginBottom: "12px" }}>
              Une demande d&apos;onboarding a été créée pour <strong>{employeeName}</strong>. Veuillez compléter le
              questionnaire avant le <strong>{dueDate}</strong>.
            </Text>
          </Section>

          <Hr />

          <Section style={{ textAlign: "center", marginBottom: "20px" }}>
            <Button
              href={questionnaireUrl}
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
              Compléter le questionnaire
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
  const html = await render(<QuestionnairePending {...props} />);
  const text = await render(<QuestionnairePending {...props} />, { plainText: true });
  return { html, text };
}
