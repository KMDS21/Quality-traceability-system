import type { ResourceConfig } from "./ResourcePage"

const activeField = {
  name: "isActive",
  label: "Active",
  type: "checkbox" as const,
}

export const resourceConfigs: Record<string, ResourceConfig> = {
  suppliers: {
    title: "Suppliers",
    description: "The companies whose raw material is traced.",
    path: "/suppliers",
    searchable: true,
    deletable: true,
    deleteWarning: "Deleting a supplier also deletes its raw materials and their jobs.",
    columns: [
      { key: "name", label: "Name" },
      { key: "notes", label: "Notes" },
      { key: "isActive", label: "Status", format: "boolean" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "notes", label: "Notes", type: "textarea" },
      activeField,
    ],
  },

  plants: {
    title: "Plants",
    description: "Factory sites where raw material is received and jobs run.",
    path: "/plants",
    searchable: true,
    deletable: true,
    deleteWarning: "Deleting a plant also deletes its jobs.",
    columns: [
      { key: "name", label: "Name" },
      { key: "location", label: "Location" },
      { key: "isActive", label: "Status", format: "boolean" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "location", label: "Location" },
      activeField,
    ],
  },

  batches: {
    title: "Raw material",
    description: "A raw material supplied by a supplier. The supplier and material pair is unique.",
    path: "/batches",
    searchable: true,
    deletable: true,
    deleteWarning: "Deleting a raw material also deletes its jobs.",
    columns: [
      { key: "supplier.name", label: "Supplier" },
      { key: "materialType", label: "Raw material" },
      { key: "status", label: "Status", format: "capitalize" },
    ],
    fields: [
      {
        name: "supplierId",
        label: "Supplier",
        type: "select",
        required: true,
        optionsFrom: "suppliers",
      },
      { name: "materialType", label: "Raw material", required: true },
      {
        name: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "active", label: "Active" },
          { value: "quarantined", label: "Quarantined" },
          { value: "closed", label: "Closed" },
        ],
      },
      { name: "remarks", label: "Remarks", type: "textarea" },
    ],
  },

  workstations: {
    title: "Workstations",
    description: "The physical places on the floor where a stage runs.",
    path: "/workstations",
    searchable: true,
    deletable: true,
    columns: [
      { key: "name", label: "Name" },
      { key: "location", label: "Location" },
      { key: "isActive", label: "Status", format: "boolean" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "location", label: "Location", placeholder: "e.g. Cutting bay" },
      activeField,
    ],
  },

  stages: {
    title: "Process stages",
    description: "The stages a job can run. Used stages can be deactivated instead.",
    path: "/stages",
    array: true,
    deletable: true,
    deleteWarning:
      "Deleting a stage removes it from every job's sequence and deletes its recorded stage actions.",
    params: { includeInactive: true },
    columns: [
      { key: "name", label: "Stage" },
      { key: "workstation.name", label: "Workstation" },
      { key: "isActive", label: "Status", format: "boolean" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      {
        name: "workstationId",
        label: "Workstation",
        type: "select",
        required: true,
        requiredOnEdit: true,
        optionsFrom: "workstations",
        creatableFrom: "workstations",
      },
      activeField,
    ],
  },

  dieTypes: {
    title: "Die types",
    description: "The products the factory makes from the raw material.",
    path: "/die-types",
    searchable: true,
    deletable: true,
    deleteWarning: "Deleting a die type also deletes the jobs that use it.",
    columns: [
      { key: "name", label: "Name" },
      { key: "isActive", label: "Status", format: "boolean" },
    ],
    fields: [{ name: "name", label: "Name", required: true }, activeField],
  },

  plateTypes: {
    title: "Plate types",
    description: "The plates that make up each die type. Only Solid Die and Hollow Mandrel vary by complexity.",
    path: "/plate-types",
    array: true,
    deletable: true,
    deleteWarning:
      "Deleting a plate type also removes its process templates. Jobs that use it must be deleted first.",
    columns: [
      { key: "dieType.name", label: "Die type" },
      { key: "name", label: "Plate" },
      { key: "hasComplexity", label: "Complexity", format: "yesNo" },
      { key: "isActive", label: "Status", format: "boolean" },
    ],
    fields: [
      {
        name: "dieTypeId",
        label: "Die type",
        type: "select",
        required: true,
        requiredOnEdit: true,
        optionsFrom: "dieTypes",
      },
      { name: "name", label: "Plate name", required: true, placeholder: "e.g. Mandrel" },
      {
        name: "hasComplexity",
        label: "Has Simple / Medium / Complex variants",
        type: "checkbox",
        defaultChecked: false,
      },
      activeField,
    ],
  },

  failReasons: {
    title: "Fail reasons",
    description: "Categories required whenever a stage is marked Fail.",
    path: "/fail-reasons",
    array: true,
    deletable: true,
    params: { includeInactive: true },
    columns: [
      { key: "name", label: "Reason" },
      { key: "isActive", label: "Status", format: "boolean" },
    ],
    fields: [{ name: "name", label: "Name", required: true }, activeField],
  },

  users: {
    title: "Users",
    description: "Admins manage the system; managers run jobs on the floor.",
    path: "/users",
    searchable: true,
    columns: [
      { key: "name", label: "Name" },
      { key: "email", label: "Email" },
      { key: "role", label: "Role", format: "capitalize" },
      { key: "isActive", label: "Status", format: "boolean" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "email", label: "Email", required: true, createOnly: true },
      {
        name: "password",
        label: "Password",
        type: "password",
        required: true,
        requiredOnEdit: false,
      },
      {
        name: "role",
        label: "Role",
        type: "select",
        options: [
          { value: "manager", label: "Manager" },
          { value: "admin", label: "Admin" },
        ],
      },
      activeField,
    ],
  },
}
