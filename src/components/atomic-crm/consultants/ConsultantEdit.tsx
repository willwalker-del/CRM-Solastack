import { EditBase, Form } from "ra-core";
import { Card, CardContent } from "@/components/ui/card";

import { FormToolbar } from "../layout/FormToolbar";
import { ConsultantAside } from "./ConsultantAside";
import { ConsultantInputs } from "./ConsultantInputs";
import { normalizeConsultant } from "./normalizeConsultant";

export const ConsultantEdit = () => (
  <EditBase actions={false} redirect="show" transform={normalizeConsultant}>
    <div className="mt-2 flex gap-8">
      <Form className="flex flex-1 flex-col gap-4 pb-2">
        <Card>
          <CardContent>
            <ConsultantInputs />
            <FormToolbar />
          </CardContent>
        </Card>
      </Form>

      <ConsultantAside link="show" />
    </div>
  </EditBase>
);
