import { Html, Head, Body, Container, Heading, Text, Section, Hr } from "@react-email/components";
import { render } from "@react-email/render";
import React from "react";

interface Props {
  employeeName: string;
  requestType: string;
  completedAt: string;
}

export default function RequestComplete({ employeeName, requestType, completedAt }: Props) {
  return (
    <Html>
      <Head />
      <Body style={{ fontFamily: "Arial, sans-serif", backgroundColor: "#f4f4f4", margin: 0, padding: 20 }}>
        <Container style={{ maxWidth: "600px", margin: "0 auto", backgroundColor: "#ffffff", borderRadius: 8, padding: 20 }}>
          <Heading style={{ color: "#333333", fontSize: "24px", marginBottom: "16px" }}>
            Demande clôturée
          </Heading>

          <Hr />

          <Section style={{ marginBottom: "20px" }}>
            <Text style={{ fontSize: "16px", color: "#666666", marginBottom: "12px" }}>
              La demande {requestType === "ONBOARDING" ? "d'onboarding" : "de départ"} pour{" "}
              <strong>{employeeName}</strong> a été clôturée le <strong>{completedAt}</strong>.
            </Text>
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
  const html = await render(<RequestComplete {...props} />);
  const text = await render(<RequestComplete {...props} />, { plainText: true });
  return { html, text };
}
