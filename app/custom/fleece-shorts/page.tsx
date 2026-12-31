import Designer from "../designer";
import {editors} from "@/lib/hoodie";

export const metadata = {
  title: "Custom Fleece Shorts",
  description: "Design Everyday or Drawcord fleece shorts with custom colors, lettering and logos.",
  alternates: {canonical:editors.shorts.path}
};

export default function CustomShorts(){
  return <Designer kind="shorts"/>;
}
