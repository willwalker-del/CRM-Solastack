import { MapPin } from "lucide-react";
import { useCreatePath, useRecordContext } from "ra-core";
import { Link } from "react-router";
import { Card } from "@/components/ui/card";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Consultant } from "../types";
import { ConsultantAvatar } from "./ConsultantAvatar";

export const ConsultantCard = () => {
  const createPath = useCreatePath();
  const record = useRecordContext<Consultant>();
  const { noteStatuses } = useConfigurationContext();
  if (!record) return null;

  const status = noteStatuses.find((s) => s.value === record.status);
  const location = [record.city, record.state_abbr].filter(Boolean).join(", ");

  return (
    <Link
      to={createPath({ resource: "consultants", id: record.id, type: "show" })}
      className="no-underline"
    >
      <Card className="h-full min-h-[200px] flex flex-col justify-between p-4 hover:bg-muted">
        <div className="flex flex-col items-center gap-1">
          <ConsultantAvatar />
          <div className="text-center mt-1">
            <h6 className="text-sm font-medium">{record.name}</h6>
            {record.organization && (
              <p className="text-xs text-muted-foreground">
                {record.organization}
              </p>
            )}
            {(status || location) && (
              <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
                {status && (
                  <span className="flex items-center gap-1.5 font-medium">
                    <span
                      className="inline-block w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: status.color }}
                    />
                    {status.label}
                  </span>
                )}
                {location && (
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <MapPin className="w-3 h-3 shrink-0" aria-hidden />
                    {location}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
        {record.specialty && (
          <p className="text-xs text-center text-muted-foreground">
            {record.specialty}
          </p>
        )}
      </Card>
    </Link>
  );
};
