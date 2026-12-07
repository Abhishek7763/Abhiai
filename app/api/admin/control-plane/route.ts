import { NextRequest, NextResponse } from "next/server";
import {
  addGroupMember,
  createGroup,
  createModel,
  createProvider,
  createProviderKey,
  createRoutingRule,
  listAuditLogs,
  listGroups,
  listHealth,
  listModels,
  listProviderKeys,
  listProviders,
  listRoutingRules,
} from "@/lib/admin/service";
import { requireAdmin } from "@/lib/supabase/auth";

export async function GET() {
  try {
    await requireAdmin();
    const [providers, providerKeys, models, groups, routingRules, health, auditLogs] =
      await Promise.all([
        listProviders(),
        listProviderKeys(),
        listModels(),
        listGroups(),
        listRoutingRules(),
        listHealth(),
        listAuditLogs(),
      ]);

    return NextResponse.json({
      providers,
      providerKeys,
      models,
      groups,
      routingRules,
      health,
      auditLogs,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Admin access denied.";
    return NextResponse.json(
      { error: message },
      { status: message === "Authentication required." ? 401 : 403 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body = await request.json();

    switch (body?.resource) {
      case "provider":
        return NextResponse.json({
          data: await createProvider({
            name: String(body.name ?? ""),
            slug: String(body.slug ?? ""),
            kind: body.kind,
            baseUrl: body.baseUrl,
            enabled: body.enabled,
          }),
        }, { status: 201 });

      case "provider_key":
        return NextResponse.json({
          data: await createProviderKey({
            providerId: String(body.providerId),
            label: String(body.label ?? ""),
            secretRef: String(body.secretRef ?? ""),
            enabled: body.enabled,
          }),
        }, { status: 201 });

      case "model":
        return NextResponse.json({
          data: await createModel({
            providerId: String(body.providerId),
            modelKey: String(body.modelKey ?? ""),
            label: String(body.label ?? ""),
            capabilities: Array.isArray(body.capabilities) ? body.capabilities.map(String) : [],
            contextWindow: body.contextWindow,
            priority: body.priority,
            enabled: body.enabled,
          }),
        }, { status: 201 });

      case "group":
        return NextResponse.json({
          data: await createGroup({
            slug: String(body.slug ?? ""),
            label: String(body.label ?? ""),
            description: body.description,
            enabled: body.enabled,
          }),
        }, { status: 201 });

      case "group_member":
        return NextResponse.json({
          data: await addGroupMember({
            groupId: String(body.groupId),
            modelId: String(body.modelId),
            priority: body.priority,
          }),
        }, { status: 201 });

      case "routing_rule":
        return NextResponse.json({
          data: await createRoutingRule({
            name: String(body.name ?? ""),
            requiredCapabilities: Array.isArray(body.requiredCapabilities)
              ? body.requiredCapabilities.map(String)
              : [],
            preferredGroupId: body.preferredGroupId,
            maxInputTokens: body.maxInputTokens,
            maxOutputTokens: body.maxOutputTokens,
            priority: body.priority,
            enabled: body.enabled,
          }),
        }, { status: 201 });

      default:
        return NextResponse.json({ error: "Unknown admin resource." }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Admin request failed.";
    return NextResponse.json(
      { error: message },
      { status: message === "Authentication required." ? 401 : 403 },
    );
  }
}
