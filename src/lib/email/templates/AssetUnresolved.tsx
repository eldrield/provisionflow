import { Html, Head, Body, Container, Heading, Text, Section } from "@react-email/components";
import { render } from "@react-email/render";
import React from "react";

interface Props {
  assetTag: string;
}

export default function AssetUnresolved({ assetTag }: Props) {
  return (
    <Html>
      <Head />
      <Body style={{ fontFamily: "Arial, sans-serif", backgroundColor: "#f4f4f4", margin: 0, padding: 20 }}>
        <Container style={{ maxWidth: "600px", margin: "0 auto", backgroundColor: "#ffffff", borderRadius: 8, padding: 20 }}>
          <Heading style={{ color: "#333333", fontSize: "24px", marginBottom: "16px" }}>
            Actif Non Trouvé en Inventaire
          </Heading>

          <Section style={{ marginBottom: "20px" }}>
            <Text style={{ fontSize: "16px", color: "#666666", marginBottom: "12px" }}>
              Bonjour,
            </Text>
            <Text style={{ fontSize: "16px", color: "#666666", marginBottom: "12px" }}>
              Un actif n'a pas été trouvé dans l'inventaire :
            </Text>
          </Section>

          <Section style={{ backgroundColor: "#f8f9fa", padding: "16px", borderRadius: 6, marginBottom: "20px" }}>
            <Text style={{ fontSize: "16px", color: "#333333", marginBottom: "8px" }}>
              <strong>Tag d'actif :</strong> {assetTag}
            </Text>
            <Text style={{ fontSize: "16px", color: "#333333", marginBottom: "0px" }}>
              Veuillez vérifier et régulariser l'inventaire.
            </Text>
          </Section>

          <Section style={{ marginTop: "20px" }}>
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
  const html = await render(<AssetUnresolved {...props} />);
  const text = await render(<AssetUnresolved {...props} />, { plainText: true });
  return { html, text };
}
