import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Section,
  Text,
} from "@react-email/components";
import { render } from "@react-email/render";
import React from "react";

export interface QuestionnaireReminderProps {
  employeeName: string;
  questionnaireUrl: string;
  dueDate: string;
}

export default function QuestionnaireReminder({
  employeeName,
  questionnaireUrl,
  dueDate,
}: QuestionnaireReminderProps) {
  return (
    <Html>
      <Head />
      <Body style={main}>
        <Container style={container}>
          <Heading style={heading}>Rappel — questionnaire en attente</Heading>
          <Text style={text}>
            Bonjour,
          </Text>
          <Text style={text}>
            Nous vous rappelons que le questionnaire d&apos;onboarding pour <strong>{employeeName}</strong> est toujours en attente.
          </Text>
          <Text style={text}>
            Date limite : <strong>{dueDate}</strong>
          </Text>
          <Text style={text}>
            Merci de le compléter dès que possible.
          </Text>
          <Section style={buttonContainer}>
            <Button style={button} href={questionnaireUrl}>
              Compléter le questionnaire
            </Button>
          </Section>
          <Hr style={hr} />
          <Text style={footer}>
            Cet e-mail a été envoyé automatiquement. Si vous avez déjà complété le questionnaire, vous pouvez ignorer ce message.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export async function renderTemplate(props: QuestionnaireReminderProps): Promise<{ html: string; text: string }> {
  const html = await render(<QuestionnaireReminder {...props} />);
  const text = await render(<QuestionnaireReminder {...props} />, { plainText: true });
  return { html, text };
}

const main = {
  backgroundColor: "#f6f9fc",
  fontFamily:
    '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif',
};

const container = {
  backgroundColor: "#ffffff",
  border: "1px solid #eaeaea",
  borderRadius: "5px",
  margin: "40px auto",
  padding: "40px",
  maxWidth: "600px",
};

const heading = {
  fontSize: "24px",
  fontWeight: "600",
  lineHeight: "1.4",
  marginBottom: "24px",
  textAlign: "center" as const,
  color: "#333",
};

const text = {
  fontSize: "16px",
  lineHeight: "1.6",
  marginBottom: "16px",
  color: "#555",
};

const buttonContainer = {
  textAlign: "center" as const,
  margin: "32px 0",
};

const button = {
  backgroundColor: "#007bff",
  borderRadius: "5px",
  color: "#fff",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  textAlign: "center" as const,
  padding: "12px 24px",
  display: "inline-block",
};

const hr = {
  border: "none",
  borderTop: "1px solid #eaeaea",
  margin: "32px 0",
};

const footer = {
  color: "#888",
  fontSize: "14px",
  lineHeight: "1.4",
  textAlign: "center" as const,
};
