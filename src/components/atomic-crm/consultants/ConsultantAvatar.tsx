import { useRecordContext } from "ra-core";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import type { Consultant } from "../types";

export const ConsultantAvatar = () => {
  const record = useRecordContext<Consultant>();
  if (!record) return null;

  return (
    <Avatar className="w-10 h-10">
      <AvatarImage
        src={record.avatar?.src}
        alt={record.name}
        className="object-cover"
      />
      <AvatarFallback className="text-sm">
        {record.name?.charAt(0)}
      </AvatarFallback>
    </Avatar>
  );
};
