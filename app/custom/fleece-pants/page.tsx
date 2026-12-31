import Designer from "../designer";
import {pantsPath} from "@/lib/hoodie";

export const metadata = {
  title: "Custom Fleece Pants",
  description: "Design wide-leg fleece pants or cargo joggers with custom colors, lettering and logos.",
  alternates: {canonical:pantsPath}
};

export default function CustomPants(){
  return <Designer kind="pants"/>;
}
