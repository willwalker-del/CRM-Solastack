import {
  ShowBase,
  type ShowBaseProps,
  useShowContext,
  useTranslate,
} from "ra-core";
import { Link } from "react-router";
import { Card, CardContent } from "@/components/ui/card";
import { useIsMobile } from "@/hooks/use-mobile";

import { MobileContent } from "../layout/MobileContent";
import MobileHeader from "../layout/MobileHeader";
import { AsideSection } from "../misc/AsideSection";
import { MobileBackButton } from "../misc/MobileBackButton";
import type { Consultant } from "../types";
import {
  ConsultantAdditionalInfo,
  ConsultantAddressInfo,
  ConsultantAside,
  ConsultantContextInfo,
  ConsultantInfo,
} from "./ConsultantAside";
import { ConsultantAvatar } from "./ConsultantAvatar";
import { ConsultantStatusSelector } from "./ConsultantInputs";

export const ConsultantShow = (props: ShowBaseProps = {}) => {
  const isMobile = useIsMobile();

  return (
    <ShowBase {...props}>
      {isMobile ? <ConsultantShowContentMobile /> : <ConsultantShowContent />}
    </ShowBase>
  );
};

const ConsultantDescription = ({ record }: { record: Consultant }) => {
  const translate = useTranslate();
  return record.description ? (
    <p className="text-sm whitespace-pre-line">{record.description}</p>
  ) : (
    <p className="text-sm text-muted-foreground">
      {translate("resources.consultants.no_description")}
    </p>
  );
};

const ConsultantShowContentMobile = () => {
  const translate = useTranslate();
  const { record, isPending } = useShowContext<Consultant>();
  if (isPending || !record) return null;

  return (
    <>
      <MobileHeader>
        <MobileBackButton to="/" />
        <div className="flex flex-1">
          <Link to="/">
            <h1 className="text-xl font-semibold">
              {translate("resources.consultants.forcedCaseName")}
            </h1>
          </Link>
        </div>
      </MobileHeader>

      <MobileContent>
        <div className="flex items-center mb-4">
          <ConsultantAvatar />
          <div className="mx-3 flex-1">
            <h2 className="text-2xl font-bold">{record.name}</h2>
          </div>
        </div>
        <div className="mb-6">
          <ConsultantDescription record={record} />
        </div>
        <AsideSection title={translate("resources.consultants.fields.status")}>
          <ConsultantStatusSelector />
        </AsideSection>
        <ConsultantInfo record={record} />
        <ConsultantAddressInfo record={record} />
        <ConsultantContextInfo record={record} />
        <ConsultantAdditionalInfo record={record} />
      </MobileContent>
    </>
  );
};

const ConsultantShowContent = () => {
  const translate = useTranslate();
  const { record, isPending } = useShowContext<Consultant>();
  if (isPending || !record) return null;

  return (
    <div className="mt-2 flex pb-2 gap-8">
      <div className="flex-1">
        <Card>
          <CardContent>
            <div className="flex items-center mb-6">
              <ConsultantAvatar />
              <div className="ml-2 flex-1">
                <h5 className="text-xl font-semibold">{record.name}</h5>
                {record.specialty && (
                  <p className="text-sm text-muted-foreground">
                    {record.specialty}
                  </p>
                )}
              </div>
            </div>
            <AsideSection
              title={translate("resources.consultants.fields.description")}
            >
              <ConsultantDescription record={record} />
            </AsideSection>
          </CardContent>
        </Card>
      </div>
      <ConsultantAside />
    </div>
  );
};
