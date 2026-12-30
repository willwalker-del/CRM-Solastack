import { Plus } from "lucide-react";
import {
  Form,
  required,
  useGetOne,
  useNotify,
  useRefresh,
  useTranslate,
  useUpdate,
} from "ra-core";
import { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { AutocompleteInput } from "@/components/admin/autocomplete-input";
import { DateInput } from "@/components/admin/date-input";
import { ReferenceInput } from "@/components/admin/reference-input";
import { TextInput } from "@/components/admin/text-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { AutocompleteCompanyInput } from "../companies/AutocompleteCompanyInput";
import { contactOptionText } from "../misc/ContactOption";
import type { Company } from "../types";

type DoNextFormValues = {
  company_id?: Company["id"];
  primary_contact_id?: Company["primary_contact_id"];
  current_software?: string | null;
  next_step?: string | null;
  next_step_due_date?: string | null;
};

export const AddDoNext = () => {
  const translate = useTranslate();
  const [open, setOpen] = useState(false);

  return (
    <>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="sm"
                variant="ghost"
                className="p-2 cursor-pointer"
                onClick={() => setOpen(true)}
                aria-label={translate("crm.dashboard.do_next_create", {
                  _: "Add a Do next item",
                })}
              />
            }
          >
            <Plus className="w-4 h-4" />
          </TooltipTrigger>
          <TooltipContent>
            {translate("crm.dashboard.do_next_create", {
              _: "Add a Do next item",
            })}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="lg:max-w-xl overflow-y-auto max-h-9/10 top-1/20 translate-y-0">
          {open ? <AddDoNextForm onClose={() => setOpen(false)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
};

const AddDoNextForm = ({ onClose }: { onClose: () => void }) => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const [update, { isPending }] = useUpdate();

  const handleSubmit = async (values: DoNextFormValues) => {
    if (values.company_id == null) return;
    try {
      await update(
        "companies",
        {
          id: values.company_id,
          data: {
            primary_contact_id: values.primary_contact_id ?? null,
            current_software: values.current_software?.trim() || null,
            next_step: values.next_step?.trim() || null,
            next_step_due_date: values.next_step_due_date || null,
          },
          previousData: { id: values.company_id },
        },
        { returnPromise: true },
      );
      notify("crm.dashboard.do_next_created", {
        _: "Do next item saved",
      });
      refresh();
      onClose();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "crm.dashboard.do_next_create_error",
        {
          type: "error",
          messageArgs: {
            _: "Could not save the Do next item",
          },
        },
      );
    }
  };

  return (
    <Form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>
          {translate("crm.dashboard.do_next_create", {
            _: "Add a Do next item",
          })}
        </DialogTitle>
      </DialogHeader>
      <ReferenceInput source="company_id" reference="companies">
        <AutocompleteCompanyInput
          label="resources.companies.forcedCaseName"
          validate={required()}
          modal
        />
      </ReferenceInput>
      <DoNextSchoolFields />
      <DialogFooter className="w-full justify-end">
        <Button type="submit" disabled={isPending}>
          {translate("ra.action.save")}
        </Button>
      </DialogFooter>
    </Form>
  );
};

const DoNextSchoolFields = () => {
  const translate = useTranslate();
  const companyId = useWatch({ name: "company_id" });
  const { setValue } = useFormContext();
  const { data: school } = useGetOne<Company>(
    "companies",
    { id: companyId },
    { enabled: companyId != null },
  );

  useEffect(() => {
    if (!school) return;
    setValue("primary_contact_id", school.primary_contact_id ?? null);
    setValue("current_software", school.current_software ?? "");
    setValue("next_step", school.next_step ?? "");
    setValue("next_step_due_date", school.next_step_due_date ?? "");
  }, [school, setValue]);

  if (companyId == null) {
    return (
      <p className="text-sm text-muted-foreground">
        {translate("crm.dashboard.do_next_pick_school", {
          _: "Choose a school to set its next action.",
        })}
      </p>
    );
  }

  return (
    <>
      {school?.next_step ? (
        <p className="text-sm text-muted-foreground">
          {translate("crm.dashboard.do_next_replace", {
            _: "This school already has a next step. Saving will replace it.",
          })}
        </p>
      ) : null}
      <ReferenceInput
        source="primary_contact_id"
        reference="contacts"
        filter={{ company_id: companyId }}
      >
        <AutocompleteInput
          label="resources.companies.fields.primary_contact_id"
          optionText={contactOptionText}
          helperText={false}
          modal
        />
      </ReferenceInput>
      <TextInput
        source="current_software"
        label="resources.companies.fields.current_software"
        helperText={false}
      />
      <TextInput
        source="next_step"
        label="resources.companies.fields.next_step"
        multiline
        helperText={false}
        validate={required()}
      />
      <DateInput
        source="next_step_due_date"
        label="resources.companies.fields.next_step_due_date"
        helperText={false}
      />
    </>
  );
};
