const AGENT_SETUP_DATA = require("../constants/agent-setup-sample-data");
const Customer = require("../models/Customer");
const GoogleUser = require("../models/GoogleUser");
const OutlookUser = require("../models/OutlookUser");
const Organization = require("../models/Organization");
const TaskAgentModel = require("../models/TaskAgentModel");
const User = require("../models/User");
const axios = require("axios");
const mongoose = require("mongoose");
const AgentModel = require("../models/AgentModel");
const AgentTask = require("../models/AgentTask");
const AgentTaskStatusModel = require("../models/AgentTaskStatusModel");
const OrganizationPrompt = require("../models/OrganizationPrompt");
const fs = require("fs");
const FormData = require("form-data");
const { organizationPromptDefaultData } = require("../seeders/saveOrganizationPrompt");
const OrganizationToken = require("../models/OrganizationToken");
const OrganizationDetail = require("../models/OrganizationDetail");

// Configure axios with proper timeouts and retry logic
const axiosInstance = axios.create({
  timeout: 300000, // 5 minutes timeout
  maxRedirects: 5,
  validateStatus: function (status) {
    return status >= 200 && status < 300; // Accept only 2xx status codes
  },
});

// Add request interceptor for logging
axiosInstance.interceptors.request.use(
  (config) => {
    console.log(`🚀 Making request to: ${config.url}`);
    return config;
  },
  (error) => {
    console.error("❌ Request interceptor error:", error);
    return Promise.reject(error);
  }
);
exports.create = async (req, res) => {
  const {
    name,
    assistant_name,
    temperature,
    model = "gpt-3.5-turbo",
    api,
    prompt,
    greeting,
  } = req.body;

  if (!name) {
    return res.status(404).json({ message: "Name is required" });
  }

  try {
    const org = await Organization.findOne({ name });
    if (org) return res.json({ message: "Name already taken." });

    const org_data = new Organization({
      name,
      assistant_name,
      temperature,
      model,
      api,
      prompt,
    });

    const new_org = await org_data.save();
    const item = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { organization: new_org._id } },
      { new: true }
    );

    if (!item) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({ message: `Organization created` });
  } catch (error) {
    res.status(500).json(error);
  }
};

exports.createUser = async (req, res) => {
  const { org_id, email, first_name, last_name, password, role, status } = req.body;

  try {
    const user_data = new User({
      organization: org_id,
      first_name,
      last_name,
      email,
      password,
      role,
      status,
    });

    await user_data.save();
    res.json({ message: `User created` });
  } catch (error) {
    res.json({ message: "Internal server error", error });
  }
};

exports.findUsers = async (req, res) => {
  const { org_id } = req.body;

  try {
    const users = await User.find({ organization: org_id }).select(["-password", "-organization"]);
    res.status(200).json({ users });
  } catch (error) {
    res.json({ message: "Internal server error", error });
  }
};

exports.editUser = async (req, res) => {
  try {
    const user_id = req.params.user_id;
    const { first_name, last_name, role, status } = req.body;
    const item = await User.findByIdAndUpdate(
      user_id,
      { $set: { first_name, last_name, role, status } },
      { new: true }
    );

    if (!item) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({ message: "User updated" });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error });
  }
};

exports.deleteUser = async (req, res) => {
  const user_id = req.params.user_id;
  try {
    const user = await User.findByIdAndDelete(user_id);
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(201).json({ message: "User deleted" });
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error });
  }
};

exports.updateOrgSettings = async (req, res) => {
  try {
    const org = await Organization.findById(id);
    if (!id) res.status(500).json({ message: "Organization is is required" });
    if (!org) {
      return res.status(404).json({ message: "Organization not found" });
    }

    return res.json({ org: orgResponsePayload });
  } catch (error) {
    res.status(500).json({ error });
  }
};

exports.getOrg = async (req, res) => {
  try {
    console.log("Get Org api called");
    let id = req?.user?.organization;
    if (req?.user?.organization) {
      id = req?.user?.organization;
    } else {
      console.log("getOrg id from query", req.query.organization);
      id = req.query.organization;
    }
    console.log("getOrg id", id);

    // 66158fe71bfe10b58cb23eea
    let organizationTokenRecord = null;
    let organizationEmail = req?.user?.externalEmail || null;
    console.log("organizationEmail", organizationEmail);
    if (!organizationEmail) {
      if (req.user.organization) {
        const user = await User.findOne({
          organization: id,
        });
        if (user) {
          organizationEmail = user.email;
        }
      }
    }
    console.log("req.user?.email", req.user?.email);
    if (req.user?.email || organizationEmail) {
      const email = req.user?.email || organizationEmail;
      organizationTokenRecord = await OrganizationToken.findOne({
        email,
      });
    }
    const org = await Organization.findById(id);
    if (!id) res.status(500).json({ message: "Organization is is required" });
    if (!org) {
      return res.status(404).json({ message: "Organization not found" });
    }
    const {
      _id,
      name,
      greeting,
      primary_assistant_prompt: primary_prompt,
      solution_prompt,
      recommendation_prompt: followup_prompt,
      prompt: internal_solution_prompt,
      schema_prompt,
      abstract_refinement_prompt,
      nltosql_prompt,
      email_outreach,
      email_reply_prompt,
      customer_outreach_prompt,
      workflow_engine_enabled,
      outreach_email_generation_prompt,
      outreach_customer_list_generation_prompt,
      temperature,
      api,
      model,
      database_name,
      redshit_work_space,
      redshift_db,
      assistant_name,
      zendesk_token,
      zendesk_user,
      zendesk_subdomain,
      hubspot_bearer_token,
      whatsappConfig,
      twilioConfig,
      twilioAccountSid,
      twilioAuthToken,
      telnyx_api_key,
      telnyx_public_key,
      telnyx_voice_assistant_id,
      telnyx_texml_app_id,
      tenant_isolation,
      industry,
    } = org;
    const orgResponsePayload = {
      _id,
      name,
      greeting,
      primary_prompt,
      solution_prompt,
      followup_prompt,
      internal_solution_prompt,
      schema_prompt,
      abstract_refinement_prompt,
      nltosql_prompt,
      email_outreach,
      email_reply_prompt,
      customer_outreach_prompt,
      workflow_engine_enabled,
      outreach_email_generation_prompt,
      outreach_customer_list_generation_prompt,
      temperature,
      api,
      model,
      database_name,
      redshit_work_space,
      redshift_db,
      email: organizationTokenRecord?.email,
      organizationToken: organizationTokenRecord?.token,
      assistant_name,
      zendesk_token,
      zendesk_user,
      zendesk_subdomain,
      hubspot_bearer_token,
      whatsappConfig,
      twilioConfig,
      twilioAccountSid,
      twilioAuthToken,
      telnyx_api_key,
      telnyx_public_key,
      telnyx_voice_assistant_id,
      telnyx_texml_app_id,
      tenant_isolation,
      industry,
    };
    return res.json({ org: orgResponsePayload });
  } catch (error) {
    res.status(500).json({ error });
  }
};

exports.getOrgDetailByPublicApi = async (req, res) => {
  try {
    const org_id = req.params.org_id;
    const org = await Organization.findById(org_id);
    if (!org) {
      return res.status(404).json({ message: "Organization not found" });
    }
    return res.json({ org });
  } catch (error) {
    res.status(500).json({ error });
  }
};

exports.editOrg = async (req, res) => {
  try {
    // update request assistant name of organization name
    if (req.body?.singleUpdate) {
      const { name = null, assistant_name = null } = req.body;
      let payload = name ? { name } : { assistant_name };
      const org = await Organization.findByIdAndUpdate(req?.user?.organization, payload, {
        new: true,
      });
      return res.json(org);
    }

    const {
      name,
      assistant_name,
      temperature,
      selectedModel,
      apiKey,
      prompt,
      greeting,
      workflowFlag,
      mockData,
      configuration,
      additionalPrompt,
      orgDbSetting,
      whatsappConfig,
      twilioConfig,
    } = req.body;

    let payload = null;
    if (configuration == "setting") {
      payload = {
        model: selectedModel,
        temperature,
        api: apiKey,
        whatsappConfig,
        twilioConfig,
        ...orgDbSetting,
      };
    } else if (configuration == "configuration") {
      payload = {
        ...additionalPrompt,
      };
    } else {
      const updatePrompt = {
        ...additionalPrompt,
        prompt: additionalPrompt.internal_solution_prompt,
      };
      payload = {
        name,
        assistant_name,
        temperature,
        model: selectedModel,
        api: apiKey,
        greeting,
        prompt,
        workflow_engine_enabled: workflowFlag,
        mock_data: mockData,
        ...updatePrompt,
      };
    }
    const org = await Organization.findByIdAndUpdate(req?.user?.organization, payload, {
      new: true,
    });
    return res.json(org);
  } catch (error) {
    res.status(500).json({ error });
  }
};

exports.upsertOrganizationDetail = async (req, res) => {
  const { orgId } = req.params;
  const { organizationDetail, website, subscriptionPlan, industry } = req.body;

  try {
    const org = await Organization.findById(orgId);
    if (!org) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const payload = {
      organization: orgId,
      organizationDetail: organizationDetail ?? "",
      website: website ?? "",
      ...(subscriptionPlan != null && { subscriptionPlan }),
      ...(industry != null && { industry }),
    };

    const detail = await OrganizationDetail.findOneAndUpdate({ organization: orgId }, payload, {
      new: true,
      runValidators: true,
      upsert: true,
    });

    if (org.organizationDetail?.toString() !== detail._id.toString()) {
      await Organization.findByIdAndUpdate(orgId, {
        organizationDetail: detail._id,
      });
    }

    return res.status(200).json(detail);
  } catch (error) {
    console.error("upsertOrganizationDetail error", error);
    return res.status(500).json({ message: "Internal server error", error: error.message });
  }
};

exports.getOrganizationDetail = async (req, res) => {
  const { orgId } = req.params;

  try {
    const org = await Organization.findById(orgId);
    if (!org) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const detail = await OrganizationDetail.findOne({ organization: orgId });
    if (!detail) {
      return res.status(404).json({ message: "Organization detail not found" });
    }

    return res.status(200).json(detail);
  } catch (error) {
    console.error("getOrganizationDetail error", error);
    return res.status(500).json({ message: "Internal server error", error: error.message });
  }
};

exports.upsertTwilioCredentials = async (req, res) => {
  const { orgId } = req.params;
  // Accept client payload keys (account_sid / auth_token) and API-style aliases
  const twilioAccountSid =
    req.body.twilioAccountSid ?? req.body.account_sid ?? req.body.accountSid ?? null;
  const twilioAuthToken =
    req.body.twilioAuthToken ?? req.body.auth_token ?? req.body.authToken ?? null;
  const telnyxApiKey = req.body.telnyx_api_key ?? req.body.telnyxApiKey ?? null;
  const telnyxPublicKey = req.body.telnyx_public_key ?? req.body.telnyxPublicKey ?? null;
  const telnyxVoiceAssistantId =
    req.body.telnyx_voice_assistant_id ?? req.body.telnyxVoiceAssistantId ?? null;
  const telnyxTexmlAppId = req.body.telnyx_texml_app_id ?? req.body.telnyxTexmlAppId ?? null;

  try {
    if (!orgId) {
      return res.status(400).json({ message: "Organization id is required" });
    }
    if (
      twilioAccountSid == null &&
      twilioAuthToken == null &&
      telnyxApiKey == null &&
      telnyxPublicKey == null &&
      telnyxVoiceAssistantId == null &&
      telnyxTexmlAppId == null
    ) {
      return res.status(400).json({
        message:
          "At least one of account_sid, auth_token, telnyx_api_key, telnyx_public_key, telnyx_voice_assistant_id, or telnyx_texml_app_id is required",
      });
    }

    const org = await Organization.findById(orgId);
    if (!org) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const update = {};
    if (twilioAccountSid != null) update.twilioAccountSid = String(twilioAccountSid).trim();
    if (twilioAuthToken != null) update.twilioAuthToken = String(twilioAuthToken).trim();
    if (telnyxApiKey != null) update.telnyx_api_key = String(telnyxApiKey).trim();
    if (telnyxPublicKey != null) update.telnyx_public_key = String(telnyxPublicKey).trim();
    if (telnyxVoiceAssistantId != null)
      update.telnyx_voice_assistant_id = String(telnyxVoiceAssistantId).trim();
    if (telnyxTexmlAppId != null) update.telnyx_texml_app_id = String(telnyxTexmlAppId).trim();

    const updatedOrg = await Organization.findByIdAndUpdate(orgId, update, { new: true });

    return res.status(200).json({
      message: "SMS credentials updated",
      org: {
        _id: updatedOrg._id,
        twilioAccountSid: updatedOrg.twilioAccountSid,
        twilioAuthToken: updatedOrg.twilioAuthToken,
        telnyx_api_key: updatedOrg.telnyx_api_key,
        telnyx_public_key: updatedOrg.telnyx_public_key,
        telnyx_voice_assistant_id: updatedOrg.telnyx_voice_assistant_id,
        telnyx_texml_app_id: updatedOrg.telnyx_texml_app_id,
        twilioConfig: updatedOrg.twilioConfig,
      },
    });
  } catch (error) {
    console.error("upsertTwilioCredentials error", error);
    return res.status(500).json({ message: "Internal server error", error: error.message });
  }
};

exports.getGreeting_botName = async (req, res) => {
  try {
    const id = req.query.org_id;
    const org = await Organization.findById(id);
    if (org) {
      return res.json({
        greeting: org.greeting,
        assistant_name: org.assistant_name,
        org_id: id,
      });
    }
    return res.status(404).json({ message: "Organization not found" });
  } catch (error) {
    res.status(500).json({ error });
  }
};

exports.getCustomerList = async (req, res) => {
  const org_id = req.params.org_id;
  try {
    const orgCustomers = await Customer.find({ organization: org_id });
    if (!orgCustomers) return res.status(404).json({ message: "Customer not found" });

    res.status(200).json({ organization: org_id, customers: orgCustomers });
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error });
  }
};
exports.createOrganizationPrompt = async (req, res) => {
  try {
    const { organizationPrompts = [], deletePromptIds = [] } = req.body;
    if (organizationPrompts?.length == 0) {
      res.status(400).json({ message: "Payload is empty", success: false });
    }
    const isDirtyRecords = organizationPrompts.filter((x) => x.isDirty);

    console.log("isDirtyRecords", isDirtyRecords);

    if (isDirtyRecords.length == 0 && deletePromptIds?.length == 0) {
      res.status(200).json({ message: "Updated successfully", success: true });
      return;
    }

    if (deletePromptIds?.length > 0) {
      for (const orgPrompt of deletePromptIds) {
        const { orgPromptId, promptId } = orgPrompt;

        await OrganizationPrompt.findByIdAndUpdate(
          orgPromptId, // ID of the OrganizationPrompt document
          { $pull: { prompts: { _id: promptId } } }, // Remove the prompt with the specified text
          { new: true } // Return the updated document
        );
      }
    }

    if (isDirtyRecords?.length > 0) {
      for (const orgPrompt of isDirtyRecords) {
        const { _id: orgPromptId, prompts } = orgPrompt;
        for (const prompt of prompts) {
          if (prompt._id.startsWith("temp-")) {
            // This is a new prompt — add it
            await OrganizationPrompt.findByIdAndUpdate(
              orgPromptId,
              {
                $push: {
                  prompts: { text: prompt.text }, // Only include fields needed
                },
              },
              { new: true }
            );
          } else {
            // await OrganizationPrompt.updateOne(
            //   { _id: orgPromptId, 'prompts._id': prompt._id },
            //   { $set: { 'prompts.$.text': prompt.text } }
            // );
            const id = new mongoose.Types.ObjectId(prompt._id);

            await OrganizationPrompt.updateOne(
              {
                _id: orgPromptId,
                "prompts._id": id,
              },
              { $set: { "prompts.$.text": prompt.text } }
            );
          }
        }
        res.status(200).json({ message: "Updated successfully" });
        return;
      }
    }
    res.status(200).json({ message: "Updated successfully", success: true });
  } catch (error) {
    res.status(500).json({ message: "Failed to save organization prompts", error });
  }
};

exports.updateOrganizationPromptCategory = async (req, res) => {
  try {
    const { orgPromptId, category } = req.body;

    if (!orgPromptId || !category) {
      res.status(400).json({ message: "OrgPromptId | category is missing", error });
    }

    await OrganizationPrompt.updateOne({ _id: orgPromptId }, { $set: { category: category } });
    res.status(200).json({ message: "Updated successfully", success: true });
  } catch (err) {
    res.status(500).json({ message: "Failed to update organization prompt category", err });
  }
};
exports.getOrganizationPrompt = async (req, res) => {
  try {
    if (!req?.user?.organization) {
      res.status(500).json({ message: "Organization is required", err });
    }
    let organizationPrompts = null;
    const organization = req?.user?.organization;
    organizationPrompts = await OrganizationPrompt.find({
      organization: organization,
    }).lean(); // If you need to populate organization details
    if (!organizationPrompts || organizationPrompts.length === 0) {
      const insertedData = await OrganizationPrompt.insertMany(
        organizationPromptDefaultData.map((category) => ({
          ...category,
          organization: organization,
        }))
      );
      organizationPrompts = await OrganizationPrompt.find({
        organization: organization,
      }).lean();
    }
    res.status(200).json({ organizationPrompts });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch organization prompts", error });
  }
};

// exports.getConnectedGmailsWithOrg = async (req, res) => {
//   try {
//     const isVerifiedFromExternalCall = req?.externalApiCall && req.organization;
//     if (isVerifiedFromExternalCall) {
//       const { gmail = null } = req.query;
//       const orgDetail = await Organization.findById(
//         req.organization._id,
//         'orgGoogleCredential'
//       ).lean();

//       const orgGoogleUsers = await GoogleUser.find({
//         organization: req.organization._id,
//       }).lean();

//       let response = orgGoogleUsers.map((x) => ({
//         ...x,
//         orgGoogleCredential: orgDetail.orgGoogleCredential,
//       }));

//       if (gmail) {
//         response = response.filter((x) => x.email == gmail);
//       }
//       res.status(200).json({
//         data: response,
//       });
//     }
//   } catch (err) {
//     res.status(500).json({ message: 'Internal server error', err });
//   }
// };

exports.getConnectedGmailsWithOrg = async (req, res) => {
  try {
    console.log("******* Get Gmail user api called *******");
    const isVerifiedFromExternalCall = req?.externalApiCall && req.organization;
    console.log("isVerifiedFromExternalCall", isVerifiedFromExternalCall);
    const from_email = req.query.from_email;
    console.log("from_email", from_email);
    let connectedGmailUsersQuery = {
      organization: req.organization._id,
    };
    console.log("connectedGmailUsersQuery", connectedGmailUsersQuery);
    if (isVerifiedFromExternalCall) {
      if (from_email) {
        connectedGmailUsersQuery.email = from_email;
      }
      // this is logged in user
      const user_email = req.user.email;
      const orgDetail = await Organization.findById(
        req.organization._id,
        "orgGoogleCredential"
      ).lean();
      console.log("orgDetail", orgDetail);
      let connectedGmailUsers = await GoogleUser.find(connectedGmailUsersQuery).lean();
      console.log("connectedGmailUsers", connectedGmailUsers);
      // So Python can use the exact granted scope when refreshing/building credentials (avoids scope mismatch)
      connectedGmailUsers = connectedGmailUsers.map((u) => ({
        ...u,
        granted_scope: u.emailCredential?.scope || "",
      }));
      console.log("connectedGmailUsers", connectedGmailUsers);

      const defaultOrgGoogleCredential = {
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uris: [process.env.GOOGLE_REDIRECT_URL],
        project_id: "cowrkr-prod",
        auth_uri: "https://accounts.google.com/o/oauth2/v2/auth",
        token_uri: "https://oauth2.googleapis.com/token",
        auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
        client_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
      };
      console.log("defaultOrgGoogleCredential", defaultOrgGoogleCredential);
      let orgGoogleCredential = orgDetail?.orgGoogleCredential;
      console.log("orgGoogleCredential", orgGoogleCredential);
      if (!orgGoogleCredential || Object.keys(orgGoogleCredential).length === 0) {
        orgGoogleCredential = defaultOrgGoogleCredential;
      }

      const responsePayload = {
        user_email,
        orgGoogleCredential,
        connectedEmails: connectedGmailUsers,
      };
      console.log("responsePayload", responsePayload);
      res.status(200).json({
        data: responsePayload,
      });
    } else {
      res.status(500).json({ message: "Internal server error" });
    }
  } catch (err) {
    res.status(500).json({ message: "Internal server error", err });
  }
};

/**
 * Same JWT/org-token contract as getConnectedGmailsWithOrg, for the AI agent and Microsoft Graph.
 * Query: token (JWT), email (optional), from_email (mailbox to use).
 */
exports.getConnectedOutlooksWithOrg = async (req, res) => {
  try {
    const isVerifiedFromExternalCall = req?.externalApiCall && req.organization;
    const from_email = req.query.from_email;
    let connectedOutlookQuery = {
      organization: req.organization._id,
    };
    if (isVerifiedFromExternalCall) {
      if (from_email) {
        connectedOutlookQuery.email = from_email;
      }
      const user_email = req.user.email;

      let connectedOutlookUsers = await OutlookUser.find(connectedOutlookQuery).lean();
      connectedOutlookUsers = connectedOutlookUsers.map((u) => ({
        ...u,
        granted_scope: u.emailCredential?.scope || "",
      }));

      const orgMicrosoftCredential = {
        client_id: process.env.MICROSOFT_CLIENT_ID || "",
        client_secret: process.env.MICROSOFT_CLIENT_SECRET || "",
        secret_id: process.env.MICROSOFT_SECRET_ID || "",
        tenant_id: process.env.MICROSOFT_TENANT_ID || "common",
        redirect_url: process.env.MICROSOFT_REDIRECT_URL || "",
      };

      const responsePayload = {
        user_email,
        orgMicrosoftCredential,
        connectedOutlooks: connectedOutlookUsers,
      };
      res.status(200).json({
        data: responsePayload,
      });
    } else {
      res.status(500).json({ message: "Internal server error" });
    }
  } catch (err) {
    res.status(500).json({ message: "Internal server error", err });
  }
};

/**
 * Persist rotated Microsoft tokens from the AI agent. Entra ID returns a new
 * refresh_token on every redemption; the newest one must replace the stored one
 * or the saved credential eventually expires (AADSTS700082 invalid_grant).
 * Same JWT/org-token contract as getConnectedOutlooksWithOrg.
 * Body: from_email (mailbox), emailCredential (full token response).
 */
exports.updateOutlookCredentialWithOrg = async (req, res) => {
  try {
    const isVerifiedFromExternalCall = req?.externalApiCall && req.organization;
    if (!isVerifiedFromExternalCall) {
      return res.status(500).json({ message: "Internal server error" });
    }
    const { from_email, emailCredential } = req.body;
    if (!from_email || !emailCredential?.refresh_token) {
      return res.status(400).json({
        message: "from_email and emailCredential.refresh_token are required",
      });
    }
    const updated = await OutlookUser.findOneAndUpdate(
      { organization: req.organization._id, email: from_email },
      { emailCredential },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: "Outlook user not found" });
    }
    res.status(200).json({
      success: true,
      message: "Outlook credential updated",
    });
  } catch (err) {
    res.status(500).json({ message: "Internal server error", err });
  }
};

exports.callTaskAgentPythonApi = async (req, res) => {
  try {
    const { task_name, org_id } = req.body;
    if (!task_name || !org_id) {
      res.status(400).json({ success: false, message: "TaskName | OrgId are required" });
    }
    const pythonServerUri = `${process.env.AI_AGENT_SERVER_URI}/task-agent?task_name=${task_name}&org_id=${org_id}`;
    const response = await axios.post(pythonServerUri);
    return res.status(200).json({
      data: response?.data,
    });
  } catch (err) {
    res.status(500).json({ err });
  }
};

exports.deleteAgentInstruction = async (req, res) => {
  try {
    const { id } = req.params;
    const { organization } = req.user;
    await AgentModel.findByIdAndDelete(id);
    res.status(200).json({ message: "Agent instruction deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: "Internal server error", err });
  }
};
exports.getOrgAgentInstructions = async (req, res) => {
  try {
    const { organization } = req.user;
    const { from } = req.query;
    // const { agent_name } = req.query;
    // Step 1: Fetch all agents for the given organization
    let agents = await AgentModel.find({ organization });
    agents = agents.map((agent) => {
      const { isAgent, ...rest } = agent.toObject(); // convert Mongoose document to plain object
      return {
        ...rest,
        isAgent: isAgent,
      };
    });
    if (from == "chat") {
      agents = agents.filter((x) => x.isAgent == false || x.isAgent == null);
    }
    // if (agent_name) {
    //   agents = agents.filter(
    //     (x) => x.name.toLowerCase() == agent_name.toLowerCase()
    //   );
    // }

    // Step 2: Fetch all AgentInstructions for the agents in parallel
    const agentInstructions = await AgentTask.find({
      agent: { $in: agents.map((agent) => agent._id) }, // Fetch instructions for all agents in one query
    });

    // Step 3: Create a mapping of agent ID to agent instructions for easy lookup
    const instructionsMap = agentInstructions.reduce((map, instruction) => {
      if (!map[instruction.agent]) {
        map[instruction.agent] = [];
      }
      map[instruction.agent].push(instruction);
      return map;
    }, {});

    // Step 4: Merge agent data with their instructions
    const agentsWithInstructions = agents.map((agent) => {
      return {
        ...agent, // Convert Mongoose document to plain JavaScript object
        tasks: instructionsMap[agent._id] || [], // Attach instructions if they exist
      };
    });

    // Step 5: Return the response with agents and their instructions
    return res.status(200).json({
      data: agentsWithInstructions,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};

exports.updateOrgAgentInstructions = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction(); // Begin a transaction to ensure consistency
  try {
    let { _id, tasks, ...agentData } = req.body;

    // Check if the organization is present
    if (!req.user.organization) {
      return res.status(400).json({ message: "Organization id required" });
    }

    if (Object.prototype.hasOwnProperty.call(req.body, "businessDays")) {
      agentData.businessDays = Boolean(req.body.businessDays);
    }

    // Find the agent by id and update its fields
    const agent = await AgentModel.findOneAndUpdate(
      { _id: _id, organization: req.user.organization },
      { ...agentData },
      { new: true, session } // Return the updated document and use the session for the transaction
    );

    // If agent not found, return an error
    if (!agent) {
      return res.status(404).json({ message: "Agent not found" });
    }

    let updatedAgentInstructions = [];
    if (tasks && tasks.length > 0) {
      // Delete the existing instructions for this agent
      await AgentTask.deleteMany({ agent: agent._id }, { session });

      // Insert new instructions
      updatedAgentInstructions = await AgentTask.insertMany(
        tasks.map((inst) => ({
          agent: agent._id,
          name: inst.name,
          tools: inst.tools,
          instruction: inst.instruction,
        })),
        { session }
      );
    }

    await session.commitTransaction(); // Commit transaction
    session.endSession();

    console.log("Agent and Instructions updated successfully!");

    return res.status(200).json({
      message: "Agent and Instructions updated successfully!",
      agent,
      instructions: updatedAgentInstructions,
      success: true,
    });
  } catch (err) {
    await session.abortTransaction(); // Rollback transaction in case of error
    session.endSession();
    console.error("Error updating agent and instructions:", err);
    res.status(500).json({ error: err.message || "Server Error" });
  }
};

exports.getAgentTaskStatus = async (req, res) => {
  try {
    const { organization, customer } = req.query; // Expecting orgId, agentId, and customerId as query parameters
    const { agentId } = req.params;
    if (!organization || !agentId || !customer) {
      return res.status(400).json({
        message: "Missing required parameters: orgId, agentId, customerId",
      });
    }
    const tasks = await AgentTaskStatusModel.find({
      organization,
      agent: agentId,
      customer,
    })
      .populate("organization", "name _id")
      .populate("agent")
      .populate("agentTask")
      .populate("customer", "name email _id");

    if (tasks.length === 0) {
      return res.status(404).json({ message: "No tasks found for this agent and customer" });
    }

    return res.status(200).json(tasks);
  } catch (err) {
    res.status(500).json({ error: err.message || "Server Error" });
  }
};

exports.storeAgentTaskExecuteStatus = async (req, res) => {
  try {
    const { agentId, taskId } = req.params;
    const { organizationId, customerId, status } = req.body;

    // Validate required fields
    if (!agentId || !taskId || !organizationId || !customerId) {
      return res.status(400).json({ error: "Bad Request. Missing required fields." });
    }

    // Define valid statuses (in lowercase)
    const validStatuses = ["open", "in progress", "done"];

    // Create a new AgentTaskStatus entry
    const newTaskStatus = new AgentTaskStatusModel({
      agent: agentId,
      agentTask: taskId,
      organization: organizationId,
      customer: customerId,
      status: status,
    });

    // Save to database
    await newTaskStatus.save();

    res.status(201).json({
      message: "Agent task status stored successfully",
      data: newTaskStatus,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Server Error" });
  }
};

exports.getAgentTasksStatus = async (req, res) => {
  try {
    const { agentId } = req.params;
    const { organizationId, customerId } = req.query;

    // Validate required fields
    if (!agentId || !organizationId || !customerId) {
      return res.status(400).json({
        error: "Bad Request. Missing required parameters: organizationId, agentId, customerId",
      });
    }

    // Find all task statuses matching the provided filters
    const tasks = await AgentTaskStatusModel.find({
      agent: agentId,
      organization: organizationId,
      customer: customerId,
    })
      .populate("agentTask", "taskName") // Populating task details
      .populate("customer", "name") // Populating customer details
      .populate("organization", "name") // Populating organization details
      .lean();

    if (!tasks.length) {
      return res.status(404).json({ message: "No tasks found for the given criteria" });
    }

    res.status(200).json({ tasks });
  } catch (err) {
    res.status(500).json({ error: err.message || "Server Error" });
  }
};

exports.createOrgAgentInstructions = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction(); // Begin a transaction to ensure consistency
  try {
    const { id, tasks, ...agentData } = req.body;
    if (!req.user.organization) {
      res.status(400).json({ message: "Organization id required" });
    }

    if (Object.prototype.hasOwnProperty.call(req.body, "businessDays")) {
      agentData.businessDays = Boolean(req.body.businessDays);
    } else if (agentData.businessDays === undefined) {
      agentData.businessDays = false;
    }

    const agent = new AgentModel({
      ...agentData,
      organization: req.user.organization,
    });

    await agent.save({ session });

    let newAgentInstructions = [];
    if (tasks?.length > 0) {
      // 2️⃣ Insert Multiple Agent Instructions
      newAgentInstructions = await AgentTask.insertMany(
        tasks.map((inst) => ({
          agent: agent._id,
          name: inst.name,
          tools: inst.tools,
          instruction: inst.instruction,
        })),
        { session }
      );
    }
    await session.commitTransaction(); // Commit transaction
    session.endSession();

    console.log("Agent and Instructions inserted successfully!");

    return res.status(200).json({
      message: "New Agent and Instructions created successfully!",
      agent,
      instructions: newAgentInstructions,
      success: true,
    });
  } catch (err) {
    res.status(500).json({ err });
  }
};

exports.getCustomerDetail = async (req, res) => {
  const customerName = req.query.customer_name;
  try {
    if (!customerName) return res.status(404).json({ message: "Please provide customer name" });
    const customer = await Customer.findOne({
      name: { $regex: customerName, $options: "i" },
    });
    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }

    const { _id, name, email, crm_cust_id, csm_cust_id, accounting_cust_id, help_desk_cust_id } =
      customer;
    res.status(200).json({
      data: {
        _id,
        name,
        email,
        crm_cust_id: crm_cust_id ?? null,
        csm_cust_id: csm_cust_id ?? null,
        accounting_cust_id: accounting_cust_id ?? null,
        help_desk_cust_id: help_desk_cust_id ?? null,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error });
  }
};

exports.saveOrgSupportWorkflow = async (req, res) => {
  try {
    const { org_id, workflow_engine_enabled } = req.body;
    if (!org_id) {
      return res.status(400).json({ message: "Bad request" });
    }
    const updatedOrg = await Organization.findByIdAndUpdate(
      org_id,
      {
        workflow_engine_enabled: workflow_engine_enabled ? workflow_engine_enabled : false,
      },
      { new: true, runValidators: true }
    );
    if (!updatedOrg) {
      return res.status(404).json({ error: "Organization not found." });
    }
    res.status(200).json({
      message: "Organization updated successfully.",
      organization: updatedOrg,
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error });
  }
};

exports.getOrgTaskAgents = async (req, res) => {
  try {
    const { org_id } = req.params;
    const { name } = req.query;
    if (!org_id) {
      return res.status(400).json({ message: "Bad request" });
    }
    const organization = await Organization.findById(org_id).select("name");
    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }
    let filter = { organization: org_id };
    if (name) {
      filter.name = { $regex: new RegExp(name, "i") };
    }
    const taskAgents = await TaskAgentModel.find(filter);
    res.status(200).json({
      organization, // Include organization details in the response
      taskAgents,
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error });
  }
};

exports.updateOrgTaskAgents = async (req, res) => {
  try {
    const { org_id, taskAgentId } = req.params;
    if (!org_id) {
      return res.status(400).json({ message: "Bad request" });
    }
    const updateData = req.body;
    const updatedTaskAgent = await TaskAgentModel.findByIdAndUpdate(taskAgentId, updateData, {
      new: true,
    });
    if (!updatedTaskAgent) {
      return res.status(404).json({ message: "TaskAgent not found" });
    }
    res.status(200).json(updatedTaskAgent);
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error });
  }
};

exports.getOrganizationAgentSetup = async (req, res) => {
  try {
    if (req.externalApiCall && req.organization) {
      res.status(200).json(AGENT_SETUP_DATA);
    }
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error });
  }
};

exports.createOrgTaskAgents = async (req, res) => {
  try {
    const { org_id } = req.params;
    if (!org_id) {
      return res.status(400).json({ message: "Bad request" });
    }
    const { name, action, objective, who, trigger, output, tools, active, frequency } = req.body;

    if (!name) {
      return res.status(400).json({ message: "Name is required" });
    }
    // Validate Organization
    const organization = await Organization.findById(org_id);
    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }
    // Create a new TaskAgent.
    const newTaskAgent = new TaskAgentModel({
      name,
      action,
      objective,
      who,
      trigger,
      output,
      tools,
      active: typeof active === "boolean" ? active : active.toLowerCase() === "Y",
      frequency,
      organization: org_id,
    });
    await newTaskAgent.save();
    res.status(201).json(newTaskAgent);
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error });
  }
};

exports.triggerAgent = async (req, res) => {
  try {
    const { agent_name, org_id, query } = req.query;
    let session_id = Math.floor(100000 + Math.random() * 900000);
    const pythonServerUri = `${process.env.AI_AGENT_SERVER_URI}/ask/agent?agent_name=${agent_name}&org_id=${org_id}&query='run'&session_id=${session_id}`;
    axios.get(pythonServerUri);
    res.status(200).json({ message: "Agent triggered successfully" });
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error });
  }
};

exports.deleteSourceFile = async (req, res) => {
  try {
    const { company_id, file_names } = req.query;
    const headers = {
      accept: "application/json",
      "X-API-KEY": process.env.NEXT_PUBLIC_OPEN_API_KEY_FOR_CHAT,
    };
    // https://chat-backend.instwise.app/api/assistant/delete-pdfs?company_id=66158fe71bfe10b58cb23eea&file_names=5-mb-example-file.pdf
    const url = `${process.env.NEXT_PUBLIC_OPEN_API_FOR_CHAT}/assistant/delete-pdfs?company_id=${company_id}&file_names=${file_names}`;

    console.log("delete route hit");
    const response = await axios.delete(url, { headers });
    res.status(201).json(response.data);
  } catch (err) {
    res.status(500).json({ message: "Internal server error", error });
  }
};

exports.uploadOrganizationSourceUpload = async (req, res) => {
  try {
    // get file extension from the file name
    const fileExtension = req.files[0].originalname.split(".").pop();
    let url = `${process.env.NEXT_PUBLIC_OPEN_API_FOR_CHAT}/assistant/upload-pdfs`;

    console.log("uploadOrganizationSourceUpload called", url);
    const formData = new FormData();
    const files = req.files;
    if (!files || files.length == 0) {
      return res.status(400).json({ error: "No file uploaded" });
    }
    for (const file of files) {
      formData.append("files", fs.createReadStream(file.path), file.originalname);
    }
    const headers = {
      accept: "application/json",
      "X-API-KEY": process.env.NEXT_PUBLIC_OPEN_API_KEY_FOR_CHAT,
      ...formData.getHeaders(), // must be last: sets multipart Content-Type with boundary
    };
    const params = {
      company_id: req.user.organization,
    };
    const response = await axios.post(url, formData, { headers, params });
    console.log("uploadOrganizationSourceUpload response", response.data);
    res.status(201).json(response.data);
  } catch (err) {
    console.error("uploadOrganizationSourceUpload error", err);
    res.status(500).json({ message: "Failed to upload file", err });
  }
};

exports.fetchSourceFileList = async (req, res) => {
  try {
    const headers = {
      accept: "application/json",
      "X-API-KEY": process.env.NEXT_PUBLIC_OPEN_API_KEY_FOR_CHAT,
    };
    // companyId = organizationId
    const params = req.query;
    const url = `${process.env.NEXT_PUBLIC_OPEN_API_FOR_CHAT}/assistant/get-pdfs-list?company_id=${
      params.company_id
    }&page=${params.page}&search=${params.search ?? null}&sortField=${
      params.sortField ?? null
    }&sortDirection=${params.sortDirection ?? null}&limit=${params.limit}`;
    console.log("url", url);
    const response = await axios.get(url, { headers });
    res.status(200).json(response.data);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetc files", err });
  }
};

exports.organizationActionCenter = async (req, res) => {
  try {
    const { org_id } = req.params;
    const userEmail = req.user?.email;
    console.log("userEmail", userEmail);
    if (!userEmail) {
      return res.status(400).json({ message: "Logged-in user email is required" });
    }
    const assignedToLiteral = String(userEmail).replace(/'/g, "''");

    const organization = await Organization.findById(org_id);
    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const session_id = Math.floor(1000 + Math.random() * 9000);
    const base_query = `SELECT * FROM db${org_id}.action_assigned_counts aac WHERE aac.assigned_to = '${assignedToLiteral}'`;
    const actionDetailBaseQuery = `SELECT * FROM db${org_id}.actions a WHERE a.assigned_to = '${assignedToLiteral}'`;

    /**
     * Action Stats Query
     */
    const url = `${process.env.AI_AGENT_SERVER_URI}/run-sql-query?sql_query=${encodeURIComponent(
      base_query
    )}&session_id=${session_id}&org_id=${org_id}`;
    console.log("actionStatsQuery", url);
    const actionDetailQuery = `${process.env.AI_AGENT_SERVER_URI}/run-sql-query?sql_query=${encodeURIComponent(
      actionDetailBaseQuery
    )}&session_id=${session_id}&org_id=${org_id}`;

    console.log("actionDetailQuery", actionDetailQuery);

    const [actionStatsResponse, actionDetailResponse] = await Promise.all([
      axiosInstance.post(url, {}, { timeout: 300000 }),
      axiosInstance.post(actionDetailQuery, {}, { timeout: 300000 }),
    ]);

    if (actionStatsResponse?.data?.error || actionDetailResponse?.data?.error) {
      return res.status(502).json({
        message: "SQL query failed",
        error: actionStatsResponse?.data?.error || actionDetailResponse?.data?.error,
      });
    }

    const actionStats = actionStatsResponse?.data?.result?.result_set ?? [];
    const actionDetail = actionDetailResponse?.data?.result?.result_set ?? [];
    res.status(200).json({ actionStats, actionDetail });
  } catch (err) {
    console.error("organizationActionCenter error", err?.message);
    res.status(500).json({ message: "Internal server error", error: err.message });
  }
};

/**
 * Build WHERE for scored_companies from ?urgency=
 * - Very High / High → urgency column
 * - Health → value_realisation_score IN (100, 75)
 * - Might be leaving / Drifting away → churn_risk_score IN (100, 75)
 * - May want treatment → expansion_opp_score IN (100, 75)
 * Default → urgency='High'
 */
const getScoredCompaniesWhere = (req) => {
  const filter = String(req.query.urgency || "")
    .trim()
    .toLowerCase();

  if (filter === "very high") return "urgency='Very High'";
  if (filter === "health") return "value_realisation_score IN (100, 75)";
  if (filter === "might be leaving" || filter === "drifting away") {
    return "churn_risk_score IN (100, 75)";
  }
  if (filter === "may want treatment") return "expansion_opp_score IN (100, 75)";

  // High (default) and any unknown urgency value
  return "urgency='High'";
};

// Industry -> dashboard query configs (table + optional WHERE builder)
const INDUSTRY_DASHBOARD_QUERIES = {
  "dental clinic": [
    { key: "dentalDashboard", table: "dental_dashboard" },
    {
      key: "scoredCompanies",
      table: "scored_companies",
      getWhere: getScoredCompaniesWhere,
    },
  ],
  distributor: [
    { key: "distributorSummary", table: "customer360" },
    { key: "countView", table: "customer_dashboard" },
  ],
};

/**
 * Bucket a score into normal / high / veryHigh.
 * - normal:    < 70
 * - high:      70–90 inclusive
 * - veryHigh:  > 90
 */
const scoreBucket = (value) => {
  const score = Number(value);
  if (Number.isNaN(score) || score < 70) return "normal";
  if (score <= 90) return "high";
  return "veryHigh";
};

const emptyScoreCounts = () => ({ veryHigh: 0, high: 0, normal: 0 });

/**
 * Distributor dashboard payload from customer360 rows.
 * countView comes from customer_dashboard; scoreCounts derived from all rows.
 */
const buildDistributorDashboardPayload = (customers = []) => {
  const rows = Array.isArray(customers) ? customers : [];

  const churnScore = emptyScoreCounts();
  const opportunityScore = emptyScoreCounts();

  for (const row of rows) {
    churnScore[scoreBucket(row.churn_score)] += 1;
    opportunityScore[scoreBucket(row.opportunity_score)] += 1;
  }

  return {
    customers: rows,
    scoreCounts: {
      churnScore,
      opportunityScore,
    },
  };
};

exports.getOrganizationDashboardData = async (req, res) => {
  try {
    const industry = (req.query.industry || "").trim().toLowerCase();
    if (!industry) {
      return res.status(400).json({ message: "industry query param is required" });
    }

    const queryConfigs = INDUSTRY_DASHBOARD_QUERIES[industry];
    if (!queryConfigs) {
      return res.status(200).json({});
    }

    const org_id = req.user.organization.toString();
    const runQuery = async ({ table, where, getWhere }) => {
      const session_id = Math.floor(1000 + Math.random() * 9000);
      const resolvedWhere = typeof getWhere === "function" ? getWhere(req) : where;
      const sql_query = resolvedWhere
        ? `SELECT * FROM db${org_id}.${table} WHERE ${resolvedWhere}`
        : `SELECT * FROM db${org_id}.${table}`;
      console.log("sql_query", sql_query);
      const url =
        process.env.AI_AGENT_SERVER_URI +
        `/run-sql-query?sql_query=${encodeURIComponent(
          sql_query
        )}&session_id=${session_id}&org_id=${org_id}`;
      const response = await axiosInstance.post(url, {}, { timeout: 300000 });
      const resultSet = response?.data?.result?.result_set;
      if (!Array.isArray(resultSet)) {
        console.warn(
          `Dashboard data: result_set missing/null for industry ${industry} ${table}. SQL response:`,
          JSON.stringify(response?.data)
        );
      }
      return Array.isArray(resultSet) ? resultSet : [];
    };

    const results = await Promise.all(queryConfigs.map((q) => runQuery(q)));
    let data = Object.fromEntries(queryConfigs.map((q, i) => [q.key, results[i]]));

    // Distributor: shape data into card metrics for the client UI
    if (industry === "distributor") {
      data = {
        distributorSummary: {
          ...buildDistributorDashboardPayload(data.distributorSummary),
          // Counts from customer_dashboard
          countView: Array.isArray(data.countView) ? data.countView : [],
        },
      };
    }

    console.log(
      `Dashboard data for industry=${industry} org=${org_id}:`,
      JSON.stringify(data, null, 2)
    );
    return res.status(200).json(data);
  } catch (error) {
    console.error("Error fetching organization dashboard data:", error);
    return res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};

/**
 * POST /organization/dashboard/data/distributor/status
 * Body: { company_id, action_id, customer_status: "Reject" | "Complete" }
 * Updates main.actions.status for action_id (from customer360) under tenant_id
 */
exports.updateDistributorCustomerStatus = async (req, res) => {
  try {
    if (!req.user?.organization) {
      return res.status(400).json({ message: "Organization id required" });
    }

    const company_id = String(req.body?.company_id || "").trim();
    const rawStatus = String(req.body?.customer_status || "").trim();
    const action_id = String(req.body?.action_id || "").trim();
    if (!action_id) {
      return res.status(400).json({ message: "action_id is required" });
    }

    if (!company_id) {
      return res.status(400).json({ message: "company_id is required" });
    }
    if (!rawStatus) {
      return res.status(400).json({ message: "customer_status is required" });
    }

    const allowedStatuses = {
      reject: "Reject",
      rejected: "Reject",
      complete: "Completed",
      completed: "Completed",
    };
    const customer_status = allowedStatuses[rawStatus.toLowerCase()];
    if (!customer_status) {
      return res.status(400).json({
        message:
          "customer_status must be 'Reject' or 'Complete' (or 'Completed')",
      });
    }

    const org_id = req.user.organization.toString();
    const tenantIdLiteral = org_id.replace(/'/g, "''");
    const actionIdLiteral = action_id.replace(/'/g, "''");
    const statusLiteral = customer_status.replace(/'/g, "''");
    const session_id = Math.floor(1000 + Math.random() * 9000);
    const sql_query = `UPDATE main.actions a SET status = '${statusLiteral}' WHERE a.tenant_id = '${tenantIdLiteral}' AND a.id = '${actionIdLiteral}'`;

    console.log("sql_query", sql_query);
    const url =
      process.env.AI_AGENT_SERVER_URI +
      `/run-sql-query?sql_query=${encodeURIComponent(
        sql_query
      )}&session_id=${session_id}&org_id=${org_id}`;

    const response = await axiosInstance.post(url, {}, { timeout: 300000 });
    if (response?.data?.error) {
      return res.status(502).json({
        message: "Failed to update customer status",
        error: response.data.error,
        success: false,
      });
    }

    // Verify update landed in DB
    const verifySessionId = Math.floor(1000 + Math.random() * 9000);
    const verifySql = `SELECT id, tenant_id, status FROM main.actions a WHERE a.tenant_id = '${tenantIdLiteral}' AND a.id = '${actionIdLiteral}'`;
    const verifyUrl =
      process.env.AI_AGENT_SERVER_URI +
      `/run-sql-query?sql_query=${encodeURIComponent(
        verifySql
      )}&session_id=${verifySessionId}&org_id=${org_id}`;

    const verifyResponse = await axiosInstance.post(verifyUrl, {}, { timeout: 300000 });
    const verifyRows = verifyResponse?.data?.result?.result_set;
    console.log(
      "Distributor action status after update:",
      JSON.stringify(
        {
          company_id,
          action_id,
          requested_status: customer_status,
          db_rows: Array.isArray(verifyRows) ? verifyRows : [],
          verify_error: verifyResponse?.data?.error || null,
        },
        null,
        2
      )
    );

    return res.status(200).json({
      message: "Customer status updated successfully",
      company_id,
      action_id,
      customer_status,
      success: true,
    });
  } catch (error) {
    console.error("Error updating distributor customer status:", error?.message);
    const status = error?.response?.status || 500;
    return res.status(status).json({
      message: "Failed to update customer status",
      error: error?.response?.data?.error || error.message,
      success: false,
    });
  }
};

/**
 * GET /organization/dashboard/data/distributor?company_id=
 * Single customer row from distributor_summary by company_id
 */
exports.getDistributorDashboardDataCustomerDetails = async (req, res) => {
  try {
    const company_id = (req.query.company_id || "").trim();
    if (!company_id) {
      return res.status(400).json({ message: "company_id query param is required" });
    }

    if (!req.user?.organization) {
      return res.status(400).json({ message: "Organization id required" });
    }

    const org_id = req.user.organization.toString();
    const companyIdLiteral = String(company_id).replace(/'/g, "''");
    const session_id = Math.floor(1000 + Math.random() * 9000);
    const sql_query = `SELECT * FROM db${org_id}.distributor_summary WHERE company_id = '${companyIdLiteral}'`;

    console.log("sql_query", sql_query);
    const url =
      process.env.AI_AGENT_SERVER_URI +
      `/run-sql-query?sql_query=${encodeURIComponent(
        sql_query
      )}&session_id=${session_id}&org_id=${org_id}`;

    const response = await axiosInstance.post(url, {}, { timeout: 300000 });
    if (response?.data?.error) {
      return res.status(502).json({
        message: "SQL query failed",
        error: response.data.error,
      });
    }

    const resultSet = response?.data?.result?.result_set;
    console.log("Distributor Dashboard Data Customer Details", JSON.stringify(resultSet, null, 2));
    return res.status(200).json({
      data: Array.isArray(resultSet) ? resultSet : [],
    });
  } catch (error) {
    console.error("Error fetching distributor customer details:", error);
    return res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};
