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
  updateAdminResource,
  deleteAdminResource,
  upsertHealth,
} from "@/lib/admin/service";
import { createEmbeddingConfig, listEmbeddingConfigs } from "@/lib/documents/admin";
import { checkModelHealth } from "@/lib/ai/health-checker";
import { requireAdmin } from "@/lib/supabase/auth";

export async function GET() {
  try {
    await requireAdmin();
    const [providers, providerKeys, models, groups, routingRules, health, auditLogs, embeddingConfigs] =
      await Promise.all([
        listProviders(),
        listProviderKeys(),
        listModels(),
        listGroups(),
        listRoutingRules(),
        listHealth(),
        listAuditLogs(),
        listEmbeddingConfigs(),
      ]);

    return NextResponse.json({
      providers,
      providerKeys,
      models,
      groups,
      routingRules,
      health,
      auditLogs,
      embeddingConfigs,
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

    if (body?.action === "health_check") {
      const modelId = String(body.modelId ?? "");
      if (!modelId) return NextResponse.json({ error: "modelId is required." }, { status: 400 });
      const modelRows = await listModels();
      const model = (modelRows as Array<{ id: string }>).find((row) => row.id === modelId);
      if (!model) return NextResponse.json({ error: "Model not found." }, { status: 404 });
      const { getRuntimeModels } = await import("@/lib/ai/provider-registry");
      const runtime = (await getRuntimeModels()).find((item) => item.id === modelId);
      if (!runtime) return NextResponse.json({ error: "Model is not runtime-ready; configure its server secret reference first." }, { status: 409 });
      const result = await checkModelHealth(runtime);
      const { user } = await requireAdmin();
      await (await import("@/lib/server/supabase-rest")).supabaseRest({
        path: "audit_logs", method: "POST", body: {
          actor_user_id: user.id, action: "model_health.check", resource_type: "model_health",
          resource_id: modelId, metadata: result,
        }
      });
      return NextResponse.json(result);
    }

    switch (body?.resource) {
      case "embedding_config":
        return NextResponse.json({data:await createEmbeddingConfig({
          name:String(body.name??""),baseUrl:String(body.baseUrl??""),model:String(body.model??""),
          secretRef:String(body.secretRef??""),dimensions:body.dimensions==null?null:Number(body.dimensions),enabled:body.enabled!==false
        })},{status:201});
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

      case "health":
        return NextResponse.json({
          data: await upsertHealth({
            modelId: String(body.modelId),
            healthy: Boolean(body.healthy),
            latencyMs: body.latencyMs,
            errorRate: body.errorRate,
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


export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin();
    const body = await request.json();
    if (typeof body.resource !== "string" || typeof body.id !== "string" || !body.values) {
      return NextResponse.json({ error: "resource, id and values are required." }, { status: 400 });
    }
    return NextResponse.json({
      data: await updateAdminResource(body.resource, body.id, body.values),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Admin update failed.";
    return NextResponse.json({ error: message }, { status: message === "Authentication required." ? 401 : 403 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireAdmin();
    const url = new URL(request.url);
    const resource = url.searchParams.get("resource");
    const id = url.searchParams.get("id");
    if (!resource || !id) return NextResponse.json({ error: "resource and id are required." }, { status: 400 });

    return NextResponse.json({
      data: await deleteAdminResource(resource, id),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Admin delete failed.";
    return NextResponse.json({ error: message }, { status: message === "Authentication required." ? 401 : 403 });
  }
}
