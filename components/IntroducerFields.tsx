import { Select, type Option } from "@/components/Select";

type Intro = {
  firm?: string | null;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  fca_no?: string | null;
  bdm_id?: string | null;
};

export function IntroducerFields({ bdms, value }: { bdms: Option[]; value?: Intro }) {
  return (
    <div className="fields">
      <label className="f">
        Firm
        <input name="firm" required defaultValue={value?.firm ?? ""} />
      </label>
      <label className="f">
        Contact name
        <input name="contact_name" defaultValue={value?.contact_name ?? ""} />
      </label>
      <label className="f">
        Contact email
        <input name="contact_email" type="email" defaultValue={value?.contact_email ?? ""} />
      </label>
      <label className="f">
        Contact phone
        <input name="contact_phone" defaultValue={value?.contact_phone ?? ""} />
      </label>
      <label className="f">
        FCA number
        <input name="fca_no" defaultValue={value?.fca_no ?? ""} />
      </label>
      <label className="f">
        BDM
        <Select name="bdm_id" options={bdms} value={value?.bdm_id} />
      </label>
    </div>
  );
}
