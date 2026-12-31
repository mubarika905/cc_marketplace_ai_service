import Designer from "../designer";
import {editors} from "@/lib/hoodie";

export const metadata = {
  title: "Custom Fleece Tracksuits",
  description: "Customize a hoodie or zip jacket and matching fleece pants with your colors, text and logos.",
  alternates: {canonical:editors.tracksuit.path}
};

export default function CustomTracksuits(){
  return <Designer kind="tracksuit"/>;
}
