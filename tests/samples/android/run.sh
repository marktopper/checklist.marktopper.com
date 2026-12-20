#!/bin/sh
set -eu
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mvn -B -ntp -q -f pom.xml org.apache.maven.plugins:maven-dependency-plugin:3.8.1:build-classpath \
    -Dmdep.outputFile="$work/classpath"
cp=$(cat "$work/classpath")
mkdir "$work/sdk" "$work/classes"
# Android libraries bundle their bytecode inside AARs. Keep it in the test directory.
printf '%s\n' "$cp" | tr ':' '\n' | while IFS= read -r file; do
    case "$file" in
        *.aar) unzip -p "$file" classes.jar > "$work/$(basename "$file").jar" ;;
        */android-all-*.jar) ln -s "$file" "$work/sdk/" ;;
    esac
done
cp="$work/classes:$work/*:$cp"
"$JAVA_HOME/bin/javac" -proc:none -d "$work/classes" -cp "$cp" physical/app/src/main/java/invalid/pocket/Pocket.java PocketTest.java
"$JAVA_HOME/bin/java" -Drobolectric.usePreinstrumentedJars=false -Drobolectric.offline=true \
    -Drobolectric.dependency.dir="$work/sdk" -cp "$cp" org.junit.runner.JUnitCore invalid.pocket.PocketTest
